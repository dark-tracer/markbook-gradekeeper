import { createFileRoute } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { Suspense, useState } from 'react';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { BookOpen, Download, FolderOpen, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Protected } from '@/components/Protected';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog,DialogContent,DialogHeader,DialogTitle,DialogFooter } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { SourceUpload } from '@/components/lesson-planner/SourceUpload';
import { GeneratePanel } from '@/components/lesson-planner/GeneratePanel';
import { PlanPreview } from '@/components/lesson-planner/PlanPreview';
import { plannerData,openPlan,savePlan } from '@/lib/lesson-planner/data';
import { generateLesson } from '@/lib/lesson-planner/planner.functions';
import { gradeSuggestions,planSchema,validWeek,type Plan } from '@/lib/lesson-planner/model';
import { downloadPlan } from '@/lib/lesson-planner/word';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';

const description='Upload and review your weekly schedules, create editable lesson plans, and download Word documents in MarkBook.';
export const Route=createFileRoute('/lesson-planner')({head:()=>({meta:[{title:'Lesson Planner | MarkBook'},{name:'description',content:description},{property:'og:title',content:'Lesson Planner | MarkBook'},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]}),component:()=> <Protected><Suspense fallback={<p role="status" className="py-8 text-muted-foreground">Loading lesson planner…</p>}><LessonPlanner /></Suspense></Protected>});

function LessonPlanner() {
  const {user,profile}=useAuth();
  if(!user||!profile) return null;
  return <Planner userId={user.id} facilitator={profile.full_name} />;
}
function Planner({userId,facilitator}:{userId:string;facilitator:string}) {
  const queryClient=useQueryClient();
  const {data}=useSuspenseQuery({queryKey:['lesson-planner',userId],queryFn:()=>plannerData(userId),refetchOnMount:'always'});
  const refresh=()=>void queryClient.invalidateQueries({queryKey:['lesson-planner',userId]});
  const [plan,setPlan]=useState<Plan|null>(null),[id,setId]=useState<string|undefined>(),[dirty,setDirty]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState('');
  const [regenerating,setRegenerating]=useState<number|null>(null),[deleteId,setDeleteId]=useState<string|null>(null),[downloadBusy,setDownloadBusy]=useState(false);
  const [assign,setAssign]=useState(false),[assignments,setAssignments]=useState<Record<string,{grade:string;stream:string}>>({}),[assignBusy,setAssignBusy]=useState(false);
  const [pendingOpen,setPendingOpen]=useState<string|null>(null);
  const missing=data.classes.filter(c=>!c.grade_level?.trim());
  const generate=useServerFn(generateLesson);
  const generation=useMutation({mutationFn:async(input:Plan)=>{
    setError('');
    const result=await generate({data:{mode:'plan',plan:input}});
    if(!result.ok){setError(result.error);return;}
    if(result.mode!=='plan')return;
    const generated=planSchema.parse(result.plan);
    setPlan(generated);setId(undefined);setDirty(true);
    try {const saved=await savePlan(generated,userId);setId(saved);setDirty(false);refresh();toast.success('Lesson plan generated and saved');}
    catch {setError('Your plan was generated, but the draft couldn’t be saved. Click Save Draft to try again.');}
  },onError:()=>setError('Generation couldn’t finish. Please try again.')});
  const save=async()=>{if(!plan)return;setSaving(true);setError('');try {setId(await savePlan(plan,userId,id));setDirty(false);refresh();toast.success('Draft saved');}catch {setError('The draft couldn’t be saved. Check the highlighted fields and try again.');}finally{setSaving(false);}};
  const regenerate=async(index:number)=>{
    if(!plan)return;setRegenerating(index);setError('');
    try {const result=await generate({data:{mode:'activities',block:plan.blocks[index],week:plan.week,subject:plan.subject}});
      if(!result.ok){setError(result.error);return;}
      if(result.mode==='activities'){const activities=result.activities;setPlan(prev=>prev?{...prev,blocks:prev.blocks.map((b,i)=>i===index?{...b,...activities,starter_steps:[...activities.starter_steps],main_steps:[...activities.main_steps]}:b)}:prev);setDirty(true);}
    }catch {setError('Activities couldn’t be regenerated. Your edits are unchanged.');}finally{setRegenerating(null);}
  };
  const open=async(planId:string)=>{try {setPlan(await openPlan(planId));setId(planId);setDirty(false);setPendingOpen(null);setError('');}catch {setError('The saved plan couldn’t be opened. Please try again.');}};
  const download=async(value:Plan)=>{setDownloadBusy(true);try {await downloadPlan(value);}catch {setError('The Word file couldn’t be created. Check the plan fields and try again.');}finally{setDownloadBusy(false);}};
  const valid=plan&&planSchema.safeParse(plan).success&&validWeek(plan.week);
  return <div className="min-w-0 space-y-7">
    <header><h1 className="flex items-center gap-3 text-3xl font-bold"><BookOpen className="size-7 text-primary" />Lesson Planner</h1></header>
    {missing.length>0&&<div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-warning/40 bg-warning/10 p-4 text-sm"><p>Set a grade for your classes so lesson plans can group them.</p><Button variant="outline" onClick={()=>{setAssignments(Object.fromEntries(missing.map(c=>[c.id,{grade:'',stream:c.stream??''}])));setAssign(true);}}>Assign grades</Button></div>}
    <section aria-labelledby="sources-heading" className="space-y-3"><h2 id="sources-heading" className="text-xl font-bold">Documents</h2><div className="grid gap-6 lg:grid-cols-2"><SourceUpload kind="scheme" data={data} userId={userId} onDone={refresh} /><SourceUpload kind="calendar" data={data} userId={userId} onDone={refresh} /></div>
      {(data.schemes.length>0||data.calendars.length>0)&&<div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground"><span>{new Set(data.schemes.map(s=>`${s.subject}:${s.grade_level}`)).size} subject/grade schedules saved</span><span>{data.calendars.length} calendars saved</span></div>}
    </section>
    <GeneratePanel data={data} facilitator={facilitator} onGenerate={input=>{if(dirty){setError('Save your current draft before generating another plan.');return;}generation.mutate(input);}} busy={generation.isPending} />
    {error&&<p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
    {plan&&<>
      <div className="flex flex-wrap items-center justify-between gap-3 border-y py-3"><h2 className="font-bold">Lesson plan{dirty?' · Unsaved changes':''}</h2><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={saving||!valid||regenerating!==null} onClick={()=>void save()}><Save className="size-4" />{saving?'Saving…':'Save Draft'}</Button><Button disabled={!valid||downloadBusy||regenerating!==null} onClick={()=>void download(plan)}><Download className="size-4" />{downloadBusy?'Preparing Word…':'Download Word (.docx)'}</Button></div></div>
      {!valid&&<p className="text-sm text-destructive">Check the dates, duration, and grade sizes before saving or downloading.</p>}
      <PlanPreview plan={plan} onChange={p=>{setPlan(p);setDirty(true);}} onRegenerate={i=>void regenerate(i)} regenerating={regenerating} />
    </>}
    <section id="saved-plans" className="space-y-4 border-t pt-5 scroll-mt-24"><h2 className="text-xl font-bold">Saved Plans</h2>{data.plans.length===0?<p className="text-sm text-muted-foreground">No saved plans yet.</p>:<div className="overflow-x-auto"><table className="planner-table min-w-[600px]"><thead><tr><th>Subject</th><th>Week</th><th>Grades</th><th>Last edited</th><th /></tr></thead><tbody>{data.plans.map(p=><tr key={p.id}><td>{p.subject}</td><td>{p.week_number}</td><td>{p.grades.join(', ')}</td><td>{new Date(p.updated_at).toLocaleDateString('en-GB')}</td><td><div className="flex gap-1"><Button size="icon" variant="ghost" aria-label={`Open ${p.subject} week ${p.week_number}`} title="Open plan" onClick={()=>dirty?setPendingOpen(p.id):void open(p.id)}><FolderOpen className="size-4" /></Button><Button size="icon" variant="ghost" aria-label={`Download ${p.subject} week ${p.week_number}`} title="Download Word" disabled={downloadBusy} onClick={()=>void openPlan(p.id).then(download).catch(()=>setError('This plan couldn’t be downloaded. Please try again.'))}><Download className="size-4" /></Button><Button size="icon" variant="ghost" className="text-destructive" aria-label={`Delete ${p.subject} week ${p.week_number}`} title="Delete plan" onClick={()=>setDeleteId(p.id)}><Trash2 className="size-4" /></Button></div></td></tr>)}</tbody></table></div>}</section>
    <Dialog open={assign} onOpenChange={setAssign}><DialogContent className="max-h-[85dvh] overflow-y-auto"><DialogHeader><DialogTitle>Assign class grades</DialogTitle></DialogHeader><datalist id="assign-grades">{gradeSuggestions.map(g=><option key={g} value={g} />)}</datalist>{missing.map(c=><div key={c.id} className="space-y-2"><h3 className="font-semibold">{c.name}</h3><div className="grid grid-cols-2 gap-2"><Label className="space-y-2">Grade<Input aria-label={`${c.name} grade`} list="assign-grades" value={assignments[c.id]?.grade??''} onChange={e=>setAssignments(prev=>({...prev,[c.id]:{grade:e.target.value,stream:prev[c.id]?.stream??''}}))} /></Label><Label className="space-y-2">Stream<Input aria-label={`${c.name} stream`} value={assignments[c.id]?.stream??''} onChange={e=>setAssignments(prev=>({...prev,[c.id]:{grade:prev[c.id]?.grade??'',stream:e.target.value}}))} /></Label></div></div>)}<DialogFooter><Button variant="outline" onClick={()=>setAssign(false)}>Cancel</Button><Button disabled={assignBusy||!Object.values(assignments).some(a=>a.grade.trim())} onClick={async()=>{setAssignBusy(true);try{for(const [key,v]of Object.entries(assignments)){if(!v.grade.trim())continue;const {error}=await supabase.from('classes').update({grade_level:v.grade.trim(),stream:v.stream.trim()||null}).eq('id',key);if(error)throw error;}setAssign(false);refresh();}catch{toast.error('Class grades couldn’t be saved. Please try again.');}finally{setAssignBusy(false);}}}>{assignBusy?'Saving…':'Save grades'}</Button></DialogFooter></DialogContent></Dialog>
    <ConfirmDialog open={!!deleteId} onOpenChange={v=>{if(!v)setDeleteId(null);}} title="Delete lesson plan?" description="This saved plan will be permanently removed. Your source schedules stay unchanged." confirmText="Delete plan" onConfirm={async()=>{if(!deleteId)return;const {error}=await supabase.from('lesson_plans').delete().eq('id',deleteId);if(error){toast.error('This plan couldn’t be deleted. Please try again.');return;}if(id===deleteId){setPlan(null);setId(undefined);setDirty(false);}setDeleteId(null);refresh();}} />
    <ConfirmDialog open={!!pendingOpen} onOpenChange={v=>{if(!v)setPendingOpen(null);}} title="Discard unsaved changes?" description="Your saved draft will remain unchanged." confirmText="Discard and open" onConfirm={()=>pendingOpen?void open(pendingOpen):undefined} />
  </div>;
}
