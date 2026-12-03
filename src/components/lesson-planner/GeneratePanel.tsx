import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { WandSparkles } from 'lucide-react';
import { calendarRow, defaultWeek, emptyScheme, localToday, normalize, schemeRow, validDuration, weekKey, type Block, type Plan } from '@/lib/lesson-planner/model';
import type { PlannerData } from '@/lib/lesson-planner/data';

export function GeneratePanel({data,facilitator,onGenerate,busy}:{data:PlannerData;facilitator:string;onGenerate:(p:Plan)=>void;busy:boolean}) {
  const subjects=[...new Set(data.schemes.map(s=>s.subject))];
  const [subject,setSubject]=useState(subjects[0]??''),[calendarId,setCalendarId]=useState(data.calendars[0]?.id??'');
  const [chosenWeek,setChosenWeek]=useState(''),[grades,setGrades]=useState<string[]>([]);
  const [duration,setDuration]=useState(data.settings?.default_lesson_duration??60),[name,setName]=useState(facilitator),[references,setReferences]=useState(data.settings?.default_references??'');
  const [formats,setFormats]=useState<Record<string,'Practical'|'Written'>>({}),[topics,setTopics]=useState<Record<string,string>>({});
  const [manual,setManual]=useState<Record<string,{strand:string;sub_strand:string}>>({});
  useEffect(()=>{if(!subjects.includes(subject))setSubject(subjects[0]??'');},[data.schemes]);
  useEffect(()=>{if(!data.calendars.some(c=>c.id===calendarId))setCalendarId(data.calendars[0]?.id??'');},[data.calendars]);
  const schemes=useMemo(()=>data.schemes.filter(s=>normalize(s.subject)===normalize(subject)).map(s=>schemeRow.parse(s)),[data.schemes,subject]);
  const available=[...new Set(schemes.map(s=>s.grade_level))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  useEffect(()=>setGrades(available),[subject,data.schemes]);
  const weeks=data.weeks.filter(w=>w.calendar_id===calendarId).map(w=>calendarRow.parse(w));
  const week=weeks.find(w=>weekKey(w)===chosenWeek)??defaultWeek(weeks,localToday());
  const calendar=data.calendars.find(c=>c.id===calendarId);
  const assessment=week?.week_type==='Assessment';
  const blocks:Block[]=grades.map(grade=>{
    const current=schemes.find(s=>s.grade_level===grade&&s.week_number===week?.week_number);
    const earlier=schemes.filter(s=>s.grade_level===grade&&s.week_number<(week?.week_number??0)&&s.sub_strand.trim());
    const selected=earlier.find(s=>`${s.week_number}:${s.sub_strand}`===topics[grade])??earlier.at(-1);
    const row=assessment && !current?.sub_strand.trim() ? selected : current;
    const src=row??emptyScheme(grade);
    const grouped=data.classes.filter(c=>normalize(c.grade_level??'')===normalize(grade));
    const nextCalendar=weeks.filter(w=>w.start_date>(week?.end_date??'')).sort((a,b)=>a.start_date.localeCompare(b.start_date))[0];
    const next=schemes.find(s=>s.grade_level===grade&&s.week_number>(week?.week_number??0));
    const label=week?.label?.trim()||'Assessment';
    const format=formats[grade]??'Written';
    const base=src.sub_strand.endsWith(` (${label})`)?src.sub_strand.slice(0,-label.length-3):src.sub_strand;
    return {grade,streams:grouped.map(c=>c.stream?.trim()).filter((s):s is string=>!!s),size:grouped.reduce((sum,c)=>sum+(c.students?.[0]?.count??0),0),references,facilitator:name,duration,
      strand:src.strand||manual[grade]?.strand||'',sub_strand:assessment?`${base} (${label})`:src.sub_strand||manual[grade]?.sub_strand||'',
      content_standard:assessment?`Learners demonstrate ${base} through the ${label}.`:src.content_standard,
      performance_indicators:assessment?[...src.performance_indicators.filter(i=>!i.startsWith(`Complete the ${label}`)),`Complete the ${label}${format==='Practical'?' (practical)':''} independently`]:src.performance_indicators,
      core_competencies:src.core_competencies,key_words:src.key_words??[],resources:src.resources??[],topic:src.topic_number,
      assessment:assessment?format:null,next:next?`Teacher previews ${next.topic_number?`Topic ${next.topic_number} (${next.sub_strand})`:next.sub_strand}${nextCalendar?.week_type==='Break'?', which follows after the break':''}.`:'',
      starter_steps:[],main_steps:[],assessment_line:'',plenary_text:'',
    };
  });
  const blocked=busy||!calendar||!week||!grades.length||week.week_type==='Break'||!validDuration(duration)||!name.trim()||blocks.some(b=>!b.strand.trim()||!b.sub_strand.trim()||(assessment&&b.sub_strand.startsWith(' (')));
  return <section className="space-y-4 border-t pt-5 scroll-mt-24" aria-labelledby="generate-heading">
    <h2 id="generate-heading" className="text-xl font-bold">Weekly plan</h2>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Label className="space-y-2">Subject<select aria-label="Plan subject" className="planner-select" value={subject} onChange={e=>setSubject(e.target.value)}><option value="" disabled>Choose subject</option>{subjects.map(s=><option key={s}>{s}</option>)}</select></Label>
      <Label className="space-y-2">Calendar<select aria-label="Plan calendar" className="planner-select" value={calendarId} onChange={e=>{setCalendarId(e.target.value);setChosenWeek('');}}><option value="" disabled>Choose calendar</option>{data.calendars.map(c=><option key={c.id} value={c.id}>{c.term_name}, {c.academic_year}</option>)}</select></Label>
      <Label className="space-y-2">Week<select aria-label="Plan week" className="planner-select" value={week?weekKey(week):''} onChange={e=>setChosenWeek(e.target.value)}><option value="" disabled>Choose week</option>{weeks.map(w=><option key={weekKey(w)} value={weekKey(w)}>Week {w.week_number}: {new Date(w.start_date).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})} to {new Date(w.end_date).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})} ({w.week_type})</option>)}</select></Label>
      <Label className="space-y-2">Lesson duration (minutes)<Input aria-label="Lesson duration" type="number" min={11} max={1440} value={duration} onChange={e=>setDuration(Number(e.target.value))} /></Label>
      <Label className="space-y-2">Facilitator name<Input aria-label="Facilitator name" value={name} onChange={e=>setName(e.target.value)} /></Label>
      <Label className="space-y-2">References<Textarea aria-label="Plan references" value={references} onChange={e=>setReferences(e.target.value)} /></Label>
    </div>
    <fieldset className="space-y-3"><legend className="mb-3 font-semibold">Grades</legend><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {available.map(grade=>{
        const current=schemes.find(s=>s.grade_level===grade&&s.week_number===week?.week_number);
        const group=data.classes.filter(c=>normalize(c.grade_level??'')===normalize(grade));
        const choices=schemes.filter(s=>s.grade_level===grade&&s.week_number<(week?.week_number??0)&&s.sub_strand.trim());
        const selected=choices.find(s=>`${s.week_number}:${s.sub_strand}`===topics[grade])??choices.at(-1);
        return <div key={grade} className="space-y-3 rounded-md border bg-card p-3">
          <Label className="flex items-center gap-2"><Checkbox checked={grades.includes(grade)} onCheckedChange={checked=>setGrades(prev=>checked?[...prev,grade]:prev.filter(g=>g!==grade))} />{grade}</Label>
          <p className="text-xs text-muted-foreground">{group.map(c=>c.stream).filter(Boolean).join(', ')||'No streams set'}</p>
          {grades.includes(grade)&&assessment&&<>
            <Label className="block space-y-2">Assessment format<select aria-label={`${grade} Assessment Format`} className="planner-select" value={formats[grade]??'Written'} onChange={e=>setFormats(prev=>({...prev,[grade]:e.target.value==='Practical'?'Practical':'Written'}))}><option>Written</option><option>Practical</option></select></Label>
            {!current?.sub_strand.trim()&&<Label className="block space-y-2">Topic<select aria-label={`${grade} Topic`} className="planner-select" value={selected?`${selected.week_number}:${selected.sub_strand}`:''} onChange={e=>setTopics(prev=>({...prev,[grade]:e.target.value}))}><option value="" disabled>Choose earlier topic</option>{choices.map(s=><option key={`${s.week_number}:${s.sub_strand}`} value={`${s.week_number}:${s.sub_strand}`}>{s.topic_number?`Topic ${s.topic_number}: `:''}{s.sub_strand}</option>)}</select></Label>}
          </>}
          {grades.includes(grade)&&week&&!current&&!assessment&&week.week_type!=='Break'&&<>
            <p className="text-xs text-warning-foreground">No scheme entry for this week.</p>
            <Label className="block space-y-2">Strand<Input aria-label={`${grade} manual strand`} value={manual[grade]?.strand??''} onChange={e=>setManual(prev=>({...prev,[grade]:{strand:e.target.value,sub_strand:prev[grade]?.sub_strand??''}}))} /></Label>
            <Label className="block space-y-2">Sub-strand<Input aria-label={`${grade} manual sub-strand`} value={manual[grade]?.sub_strand??''} onChange={e=>setManual(prev=>({...prev,[grade]:{strand:prev[grade]?.strand??'',sub_strand:e.target.value}}))} /></Label>
          </>}
        </div>;
      })}
    </div></fieldset>
    {week?.week_type==='Break'&&<p role="status" className="rounded-md border border-warning/30 bg-warning/10 p-3 text-sm">Week {week.week_number} is marked as a break ({week.label||'Break'}). No lesson plan is needed.</p>}
    {!validDuration(duration)&&<p className="text-sm text-destructive">Enter a lesson duration from 11 to 1440 minutes.</p>}
    <Button disabled={blocked} onClick={()=>{if(calendar&&week)onGenerate({school:data.settings?.school_name??'',subject,calendar_id:calendar.id,year:calendar.academic_year,week,blocks});}}><WandSparkles className="size-4" />{busy?'Generating…':'Generate'}</Button>
  </section>;
}
