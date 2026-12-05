import { supabase } from '@/integrations/supabase/client';
import { planSchema, type Plan } from './model';

export async function plannerData(userId:string) {
  const [classes,subjects,terms,settings,schemes,calendars,weeks,plans]=await Promise.all([
    supabase.from('classes').select('id,name,grade_level,stream,created_at,students(count)').order('created_at'),
    supabase.from('class_subjects').select('subject_name'),
    supabase.from('academic_terms').select('id,term_name,academic_year,is_active').order('created_at',{ascending:false}),
    supabase.from('settings').select('default_lesson_duration,default_references,school_name').eq('user_id',userId).maybeSingle(),
    supabase.from('scheme_of_work_weeks').select('*').order('week_number'),
    supabase.from('academic_calendars').select('*').order('created_at',{ascending:false}),
    supabase.from('calendar_weeks').select('*').order('start_date'),
    supabase.from('lesson_plans').select('id,subject,week_number,grades,updated_at,calendar_id').order('updated_at',{ascending:false}),
  ]);
  for(const res of [classes,subjects,terms,settings,schemes,calendars,weeks,plans]) if(res.error) throw res.error;
  return {classes:classes.data??[],subjects:subjects.data??[],terms:terms.data??[],settings:settings.data,schemes:schemes.data??[],calendars:calendars.data??[],weeks:weeks.data??[],plans:plans.data??[]};
}
export type PlannerData=Awaited<ReturnType<typeof plannerData>>;
export async function savePlan(plan:Plan,userId:string,id?:string) {
  const valid=planSchema.parse(plan);
  const payload={user_id:userId,subject:valid.subject,calendar_id:valid.calendar_id,week_number:valid.week.week_number,week_start:valid.week.start_date,week_end:valid.week.end_date,grades:valid.blocks.map(b=>b.grade),content:valid};
  const {data,error}=await (id?supabase.from('lesson_plans').update(payload).eq('id',id):supabase.from('lesson_plans').insert(payload)).select('id').single();
  if(error) throw error;
  return data.id;
}
export async function openPlan(id:string) {
  const {data,error}=await supabase.from('lesson_plans').select('content').eq('id',id).single();
  if(error) throw error;
  return planSchema.parse(data.content);
}
