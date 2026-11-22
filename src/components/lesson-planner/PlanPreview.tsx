import { ArrowDown, ArrowUp, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { gradeLabel, headings, indicatorIntro, phases, phaseTimes, planTitle, shortDate, weekTitle, widths, type Block, type Plan } from '@/lib/lesson-planner/model';

function Steps({name,values,onChange}:{name:string;values:string[];onChange:(v:string[])=>void}) {
  const move=(i:number,d:number)=>{const next=[...values];[next[i],next[i+d]]=[next[i+d],next[i]];onChange(next);};
  return <div className="space-y-2">{values.map((v,i)=><div key={i} className="flex gap-1">
    <span className="pt-2">{i+1}.</span><Textarea aria-label={`${name} step ${i+1}`} value={v} onChange={e=>onChange(values.map((x,n)=>n===i?e.target.value:x))} />
    <div className="flex flex-col"><Button size="icon" className="size-6" variant="ghost" title="Move step up" aria-label={`${name} move ${i+1} up`} disabled={i===0} onClick={()=>move(i,-1)}><ArrowUp className="size-3" /></Button>
      <Button size="icon" className="size-6" variant="ghost" title="Move step down" aria-label={`${name} move ${i+1} down`} disabled={i===values.length-1} onClick={()=>move(i,1)}><ArrowDown className="size-3" /></Button>
      <Button size="icon" className="size-6 text-destructive" variant="ghost" title="Delete step" aria-label={`${name} delete ${i+1}`} onClick={()=>onChange(values.filter((_,n)=>n!==i))}><Trash2 className="size-3" /></Button></div>
  </div>)}<Button size="sm" variant="outline" onClick={()=>onChange([...values,''])}><Plus className="size-3" />Add step</Button></div>;
}
export function PlanPreview({plan,onChange,onRegenerate,regenerating}:{plan:Plan;onChange:(p:Plan)=>void;onRegenerate:(index:number)=>void;regenerating:number|null}) {
  const edit=(i:number,changes:Partial<Block>)=>onChange({...plan,blocks:plan.blocks.map((b,n)=>n===i?{...b,...changes}:b)});
  const text=(i:number,key:keyof Block,label:string)=>{const value=plan.blocks[i][key];return <Textarea aria-label={`${plan.blocks[i].grade} ${label}`} value={typeof value==='string'?value:Array.isArray(value)?value.join('\n'):''} onChange={e=>edit(i,{[key]:Array.isArray(value)?e.target.value.split('\n'):e.target.value})} />;};
  return <section className="space-y-6" aria-label="Editable lesson plan">
    <div className="grid gap-3 sm:grid-cols-2"><Label className="space-y-2">School name<Input value={plan.school} onChange={e=>onChange({...plan,school:e.target.value})} /></Label><Label className="space-y-2">Subject<Input value={plan.subject} onChange={e=>onChange({...plan,subject:e.target.value})} /></Label></div>
    <div className="border bg-card p-4 text-center"><h2 className="font-bold">{planTitle(plan)}</h2><p className="mt-2 font-semibold">{weekTitle(plan.week)}</p></div>
    {plan.blocks.map((b,i)=><section key={i} className="space-y-4 border-t pt-5" aria-label={`${b.grade} plan`}>
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-bold">{gradeLabel(b)}</h3><Button variant="outline" size="sm" disabled={regenerating!==null} onClick={()=>onRegenerate(i)}><RefreshCw className="size-4" />{regenerating===i?'Regenerating…':'Regenerate Activities'}</Button></div>
      <table className="planner-table"><tbody>
        <tr><th className="w-44">ACADEMIC YEAR</th><td><Input aria-label={`${b.grade} academic year`} value={plan.year} onChange={e=>onChange({...plan,year:e.target.value})} /></td></tr>
        <tr><th>WEEK ENDING</th><td><Input aria-label={`${b.grade} week ending`} type="date" value={plan.week.end_date} onChange={e=>onChange({...plan,week:{...plan.week,end_date:e.target.value}})} /></td></tr>
        <tr><th>SUBJECT</th><td><Input aria-label={`${b.grade} subject`} value={plan.subject} onChange={e=>onChange({...plan,subject:e.target.value})} /></td></tr>
        <tr><th>GRADE(S)</th><td><Input aria-label={`${b.grade} grade`} value={b.grade} onChange={e=>edit(i,{grade:e.target.value})} /><Input className="mt-2" aria-label={`${b.grade} streams`} value={b.streams.join(', ')} onChange={e=>edit(i,{streams:e.target.value.split(',').map(s=>s.trim()).filter(Boolean)})} /></td></tr>
        <tr><th>GRADE SIZE</th><td><Input aria-label={`${b.grade} grade size`} type="number" min={0} value={b.size} onChange={e=>edit(i,{size:Number(e.target.value)})} /></td></tr>
        <tr><th>REFERENCES</th><td>{text(i,'references','references')}</td></tr>
        <tr><th>NAME OF Facilitator</th><td><Input aria-label={`${b.grade} facilitator`} value={b.facilitator} onChange={e=>edit(i,{facilitator:e.target.value})} /></td></tr>
      </tbody></table>
      <div className="overflow-x-auto"><table className="planner-table min-w-[1200px]"><colgroup>{widths.map((w,k)=><col key={k} width={`${w}%`} />)}</colgroup><thead><tr>{headings.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody><tr>
        <td><Input aria-label={`${b.grade} start date`} type="date" value={plan.week.start_date} onChange={e=>onChange({...plan,week:{...plan.week,start_date:e.target.value}})} /><Input aria-label={`${b.grade} end date`} type="date" value={plan.week.end_date} onChange={e=>onChange({...plan,week:{...plan.week,end_date:e.target.value}})} /><Label className="mt-3 block space-y-2">Duration<Input aria-label={`${b.grade} duration`} type="number" min={11} max={1440} value={b.duration} onChange={e=>edit(i,{duration:Number(e.target.value)})} /></Label></td>
        <td><b>STRAND:</b>{text(i,'strand','strand')}<b>SUB-STRAND:</b>{text(i,'sub_strand','sub-strand')}</td>
        <td><b>CONTENT STANDARD:</b>{text(i,'content_standard','content standard')}</td>
        <td><p className="mb-2">{indicatorIntro}</p><Steps name={`${b.grade} Indicator`} values={b.performance_indicators} onChange={v=>edit(i,{performance_indicators:v})} /></td>
        <td><b>CORE COMPETENCIES:</b>{text(i,'core_competencies','core competencies')}<b>Key words:</b>{text(i,'key_words','key words')}</td>
        <td><p className="mb-2 font-bold">{phases[0]} ({phaseTimes(b.duration)[0]} minutes)</p><Steps name={`${b.grade} Starter`} values={b.starter_steps} onChange={v=>edit(i,{starter_steps:v})} />
          <p className="my-2 font-bold">{phases[1]} ({phaseTimes(b.duration)[1]} minutes)</p><Steps name={`${b.grade} Main`} values={b.main_steps} onChange={v=>edit(i,{main_steps:v})} />
          <b>Assessment:</b>{text(i,'assessment_line','assessment')}<p className="my-2 font-bold">{phases[2]} ({phaseTimes(b.duration)[2]} minutes)</p>{text(i,'plenary_text','plenary')}</td>
        <td>{text(i,'resources','resources')}</td>
      </tr></tbody></table></div>
    </section>)}
  </section>;
}
