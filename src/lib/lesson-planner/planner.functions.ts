import { createServerFn } from '@tanstack/react-start';
import { AuthenticationError, ConfigurationError, GatewayError } from '@lovable.dev/ai-gateway';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { blockSchema, calendarRow, MAX_FILE, planSchema } from './model';
import { readDocument } from './documents.server';
import { extractSchedule, writeActivities } from './ai.server';

const quota = 'You’ve reached 20 AI actions today. Try again tomorrow.';
function aiMessage(error:unknown, fallback:string) {
  if(error instanceof ConfigurationError || error instanceof AuthenticationError) return 'Lovable AI isn’t connected. Check the project’s AI connection before retrying.';
  if(error instanceof GatewayError) console.warn('Lesson Planner AI',error.code,error.ids);
  return fallback;
}

export const extractLessonSource = createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator(input=>{
    if(!(input instanceof FormData)) throw new Error('Expected a document');
    return input;
  }).handler(async ({data,context})=>{
    const file=data.get('file');
    const kind=data.get('kind');
    const subject=String(data.get('subject')??'').trim();
    const grades=data.getAll('grade').map(String).filter(Boolean);
    if(!(file instanceof File)||!(/\.(pdf|docx)$/i.test(file.name))||file.size>MAX_FILE||file.size===0) return {ok:false as const,error:'Choose a PDF or Word (.docx) file up to 10 MB.'};
    if(kind!=='calendar'&&(kind!=='scheme'||!subject||!grades.length||grades.length>24)) return {ok:false as const,error:'Select a subject and at least one grade.'};
    let text:string;
    try { text=await readDocument(file); }
    catch(error) { return {ok:false as const,error:error instanceof Error&&error.message==='length'?'This document is too long. Split it into shorter files and try again.':'This document couldn’t be read. Check that it opens as a PDF or Word file and try again.'}; }
    if(!text.trim()) return {ok:false as const,error:/\.pdf$/i.test(file.name)?'This PDF looks like a scan. Upload a text-based PDF or a Word version.':'This Word file contains no readable text.'};
    if(text.length>288000) return {ok:false as const,error:'This document is too long. Split it into shorter files and try again.'};
    const usage=await context.supabase.rpc('consume_lesson_ai_action');
    if(usage.error) return {ok:false as const,error:'The upload couldn’t be processed. Please try again.'};
    if(!usage.data) return {ok:false as const,error:quota};
    try {
      const review=await extractSchedule(text,kind,grades,subject);
      if(!review.rows.length) return {ok:false as const,error:'No weekly schedule was found. Check the document and try again.'};
      return {ok:true as const,review};
    } catch(error) { return {ok:false as const,error:aiMessage(error,'The weekly schedule couldn’t be extracted. Please try again.')}; }
  });

const generation = z.discriminatedUnion('mode',[
  z.object({mode:z.literal('plan'),plan:planSchema}),
  z.object({mode:z.literal('activities'),block:blockSchema,week:calendarRow,subject:z.string().min(1).max(160)}),
]);
export const generateLesson = createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator(input=>generation.parse(input)).handler(async ({data,context})=>{
    const week=data.mode==='plan'?data.plan.week:data.week;
    if(week.week_type==='Break') return {ok:false as const,error:'No lesson plan is needed for a break.'};
    if(data.mode==='plan') {
      const {data: calendar}=await context.supabase.from('academic_calendars').select('id').eq('id',data.plan.calendar_id).maybeSingle();
      if(!calendar) return {ok:false as const,error:'Choose a saved calendar to generate a plan.'};
    }
    const usage=await context.supabase.rpc('consume_lesson_ai_action');
    if(usage.error) return {ok:false as const,error:'Generation couldn’t start. Please try again.'};
    if(!usage.data) return {ok:false as const,error:quota};
    try {
      if(data.mode==='activities') {
        const {starter_steps,main_steps,assessment_line,plenary_text}=await writeActivities(data.block,week,data.subject);
        return {ok:true as const,mode:data.mode,activities:{starter_steps,main_steps,assessment_line,plenary_text}};
      }
      const plan=data.plan;
      const blocks=[];
      for(let start=0;start<plan.blocks.length;start+=3) {
        blocks.push(...await Promise.all(plan.blocks.slice(start,start+3).map(async b=>({...b,...await writeActivities(b,week,plan.subject)}))));
      }
      return {ok:true as const,mode:data.mode,plan:planSchema.parse({...plan,blocks})};
    } catch(error) { return {ok:false as const,error:aiMessage(error,'Activities couldn’t be generated. Your work is unchanged. Please try again.')}; }
  });
