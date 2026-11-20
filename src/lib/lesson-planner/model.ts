import { z } from 'zod';

export const MAX_FILE = 10 * 1024 * 1024;
export const DEFAULT_DURATION = 60;
export const BUCKET = 'lesson-planner';
export const gradeSuggestions = Array.from({ length: 12 }, (_, i) => `Grade ${i + 1}`);
export const weekTypes = ['Teaching', 'Assessment', 'Break', 'Exam', 'Event'] as const;
const list = z.array(z.string());
export const schemeRow = z.object({
  grade_level: z.string(), week_number: z.number().int().positive(), topic_number: z.string().nullable(),
  strand: z.string(), sub_strand: z.string(), content_standard: z.string(), performance_indicators: list,
  core_competencies: z.string(), key_words: list.nullable(), resources: list.nullable(),
});
export const calendarRow = z.object({
  week_number: z.number().int().positive(), start_date: z.string(), end_date: z.string(),
  week_type: z.enum(weekTypes), label: z.string().nullable(),
});
export const calendarExtraction = z.object({ term_name: z.string(), academic_year: z.string(), rows: z.array(calendarRow) });
export const activitiesSchema = z.object({ starter_steps: list, main_steps: list, assessment_line: z.string(), plenary_text: z.string() });
export const generatedSchema = activitiesSchema.extend({ key_words: list, resources: list });
export const blockSchema = generatedSchema.extend({
  grade: z.string(), streams: list, size: z.number().int().nonnegative(), references: z.string(), facilitator: z.string(),
  duration: z.number().int().min(11).max(1440), strand: z.string(), sub_strand: z.string(), content_standard: z.string(),
  performance_indicators: list, core_competencies: z.string(), topic: z.string().nullable(),
  assessment: z.enum(['Practical', 'Written']).nullable(), next: z.string(),
});
export const planSchema = z.object({
  school: z.string(), subject: z.string(), calendar_id: z.string().uuid(), year: z.string(), week: calendarRow,
  blocks: z.array(blockSchema).min(1).max(24),
});
export type SchemeRow = z.infer<typeof schemeRow>;
export type CalendarRow = z.infer<typeof calendarRow>;
export type Block = z.infer<typeof blockSchema>;
export type Plan = z.infer<typeof planSchema>;
export const emptyScheme = (grade: string): SchemeRow => ({grade_level:grade,week_number:1,topic_number:null,strand:'',sub_strand:'',content_standard:'',performance_indicators:[],core_competencies:'',key_words:null,resources:null});
export const emptyWeek: CalendarRow = {week_number:1,start_date:'',end_date:'',week_type:'Teaching',label:null};
export const normalize = (s: string) => s.trim().replace(/\s+/g,' ').toLowerCase();
export const splitLines = (v: string) => v.split('\n');
export const nonempty = (v: string[]) => v.map(x=>x.trim()).filter(Boolean);
export const validDuration = (n: number) => Number.isInteger(n) && n >= 11 && n <= 1440;
export const phaseTimes = (duration: number) => [5,duration-10,5] as const;
export const validScheme = (r: SchemeRow) => r.week_number > 0 && [r.grade_level,r.strand,r.sub_strand,r.content_standard,r.core_competencies].every(x=>x.trim()) && nonempty(r.performance_indicators).length > 0;
export const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s;
export const validWeek = (r: CalendarRow) => r.week_number > 0 && validDate(r.start_date) && validDate(r.end_date) && r.start_date<=r.end_date;
export const weekKey = (r: CalendarRow) => `${r.week_number}:${r.start_date}`;
export function defaultWeek(rows: CalendarRow[], today: string) {
  const sorted = [...rows].sort((a,b)=>a.start_date.localeCompare(b.start_date));
  return sorted.find(w=>w.start_date<=today&&today<=w.end_date) ?? sorted.find(w=>w.start_date>today) ?? sorted.at(-1);
}
export function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
const ordinal = (d: number) => `${d}${d%100>=11&&d%100<=13?'th':({1:'st',2:'nd',3:'rd'}[d%10]??'th')}`;
const month = new Intl.DateTimeFormat('en-GB',{month:'long',timeZone:'UTC'});
export const shortDate = (s: string) => s.split('-').reverse().join('/');
export function dateRange(start: string,end: string) {
  if (!validDate(start)||!validDate(end)) return '';
  const a=new Date(start),b=new Date(end);
  const left=ordinal(a.getUTCDate())+(start.slice(0,7)===end.slice(0,7)?'':` ${month.format(a)}${a.getUTCFullYear()!==b.getUTCFullYear()?`, ${a.getUTCFullYear()}`:''}`);
  return `${left} – ${ordinal(b.getUTCDate())} ${month.format(b)}, ${b.getUTCFullYear()}`;
}
export function planFilename(week: number,grades: string[]) {
  const nums=grades.map(g=>/^Grade\s*(\d+)$/i.exec(g.trim())?.[1]);
  const sorted=[...new Set(nums.map(Number))].sort((a,b)=>a-b);
  const token=nums.every(Boolean) && sorted.length>1 && sorted.every((n,i)=>n===sorted[0]+i)
    ? `Grade${sorted[0]}-${sorted.at(-1)}`
    : (nums.every(Boolean) ? sorted.map(n=>`Grade${n}`) : grades.map(g=>g.replace(/[^\p{L}\p{N}-]/gu,''))).join('_');
  return `Lesson_Plan_Week${week}_${token || 'Grades'}.docx`;
}
export const gradeLabel = (b: Block) => b.streams.length ? `${b.grade} (${b.streams.join(', ')})` : b.grade;
export const planTitle = (p: Plan) => `${(p.school.trim()||'MARKBOOK').toUpperCase()} — ${p.subject.toUpperCase()} LESSON PLAN`;
export const weekTitle = (w: CalendarRow) => `WEEK ${w.week_number}${w.label?.trim()?` — ${w.label.trim().toUpperCase()}`:''} (${dateRange(w.start_date,w.end_date)})`;
export const headings = ['Date/Day/ Duration','Strand/Sub-strand','Learning indicators /Ref no & Performance indicators','Performance Indicator','Core Competencies/Key words','Learner Activities','Teaching & Learning Resources'];
export const widths = [9,12,13,14,12,28,12];
export const phases = ['PHASE I STARTER: Preparing the brain for learning','PHASE 2: MAIN (NEW LEARNING INCLUDING ASSESSMENT):','PHASE 3: PLENARY/REFLECTION (LEARNER AND FACILITATION):'];
export const indicatorIntro = 'At the end of the lesson, learners will be able to:';
