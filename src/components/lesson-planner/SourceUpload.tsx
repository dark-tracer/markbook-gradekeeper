import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useMutation } from '@tanstack/react-query';
import { FileText, Plus, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog,DialogContent,DialogHeader,DialogTitle,DialogFooter } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { supabase } from '@/integrations/supabase/client';
import { extractLessonSource } from '@/lib/lesson-planner/planner.functions';
import { BUCKET, MAX_FILE, emptyScheme, emptyWeek, gradeSuggestions, nonempty, normalize, validScheme, validWeek, weekTypes, type SchemeRow, type CalendarRow } from '@/lib/lesson-planner/model';
import type { PlannerData } from '@/lib/lesson-planner/data';

type Review={kind:'scheme';rows:SchemeRow[]}|{kind:'calendar';rows:CalendarRow[];term_name:string;academic_year:string};
export function SourceUpload({kind,data,userId,onDone}:{kind:'scheme'|'calendar';data:PlannerData;userId:string;onDone:()=>void}) {
  const [file,setFile]=useState<File|null>(null),[subject,setSubject]=useState(''),[grades,setGrades]=useState<string[]>([]),[gradeText,setGradeText]=useState('');
  const [term,setTerm]=useState(data.terms.find(t=>t.is_active)?.id??data.terms[0]?.id??'new');
  const [review,setReview]=useState<Review|null>(null),[error,setError]=useState(''),[saving,setSaving]=useState(false),[replace,setReplace]=useState(false);
  const [noticed,setNoticed]=useState(false),[notice,setNotice]=useState(false);
  useEffect(()=>setNoticed(localStorage.getItem(`lesson-ai-notice:${userId}`)==='yes'),[userId]);
  const extract=useServerFn(extractLessonSource);
  const extraction=useMutation({mutationFn:async()=>{
    if(!file) return;
    const form=new FormData();form.set('file',file);form.set('kind',kind);form.set('subject',subject);grades.forEach(g=>form.append('grade',g));
    const result=await extract({data:form});
    if(!result.ok) {setError(result.error);return;}
    const found=result.review;
    if(found.kind==='scheme') setReview({kind:'scheme',rows:found.rows.map(r=>({...r,performance_indicators:[...r.performance_indicators],key_words:r.key_words?[...r.key_words]:null,resources:r.resources?[...r.resources]:null}))});
    else {
      const name=found.term_name??'',year=found.academic_year??'';
      setReview({kind:'calendar',rows:found.rows.map(r=>({...r})),term_name:name,academic_year:year});
      if(term==='new') setTerm(data.terms.find(t=>normalize(t.term_name)===normalize(name)&&normalize(t.academic_year)===normalize(year))?.id??'new');
    }
  },onError:()=>setError('The upload couldn’t be read. Please try again.')});
  const selectFile=(f:File|undefined)=>{
    if(!f) return;
    if(!/\.(pdf|docx)$/i.test(f.name)||f.size>MAX_FILE||f.size===0) {setError('Choose a PDF or Word (.docx) file up to 10 MB.');setFile(null);return;}
    setError('');setFile(f);
  };
  const candidates=[...new Set([...gradeSuggestions,...data.classes.map(c=>c.grade_level).filter((g):g is string=>!!g),...grades])];
  const replacing=data.schemes.some(s=>normalize(s.subject)===normalize(subject)&&grades.some(g=>normalize(g)===normalize(s.grade_level)));
  const valid=review && review.rows.length>0 && (review.kind==='scheme'
    ? review.rows.every(validScheme)&&grades.every(g=>review.rows.some(r=>r.grade_level===g))&&new Set(review.rows.map(r=>`${r.grade_level}:${r.week_number}`)).size===review.rows.length
    : review.term_name.trim()&&review.academic_year.trim()&&review.rows.every(validWeek)&&new Set(review.rows.map(r=>r.start_date)).size===review.rows.length);
  const save=async(confirmed=false)=>{
    if(!review||!file||!valid) return;
    if(replacing&&!confirmed&&kind==='scheme') {setReplace(true);return;}
    setSaving(true);setError('');
    const path=`${userId}/${crypto.randomUUID()}/${file.name.replace(/[^\p{L}\p{N}_.-]/gu,'_')}`;
    let uploaded=false;
    try {
      const upload=await supabase.storage.from(BUCKET).upload(path,file,{upsert:false});
      if(upload.error) throw upload.error;
      uploaded=true;
      const details=review.kind==='scheme'?{subject:subject.trim(),grades}:{term_id:term==='new'?null:term,term_name:review.term_name.trim(),academic_year:review.academic_year.trim()};
      const rows=review.kind==='scheme'?review.rows.map(r=>({...r,performance_indicators:nonempty(r.performance_indicators),key_words:r.key_words?.length?nonempty(r.key_words):null,resources:r.resources?.length?nonempty(r.resources):null})):review.rows;
      const saved=await supabase.rpc('save_lesson_source',{_kind:kind,_path:path,_name:file.name,_details:details,_rows:rows,_replace:confirmed});
      if(saved.error) throw saved.error;
      if(saved.data.length) await supabase.storage.from(BUCKET).remove(saved.data);
      toast.success(kind==='scheme'?'Scheme of work saved':'Academic calendar saved');setReview(null);setFile(null);setReplace(false);onDone();
    } catch {if(uploaded) await supabase.storage.from(BUCKET).remove([path]);setError('This source couldn’t be saved. Your existing schedule is unchanged. Please try again.');}
    finally {setSaving(false);}
  };
  const start=()=>{setError('');if(!noticed) setNotice(true);else extraction.mutate();};
  const updateScheme=(index:number,key:keyof SchemeRow,value:unknown)=>setReview(prev=>prev?.kind==='scheme'?{...prev,rows:prev.rows.map((r,i)=>i===index?{...r,[key]:value}:r)}:prev);
  const updateWeek=(index:number,key:keyof CalendarRow,value:unknown)=>setReview(prev=>prev?.kind==='calendar'?{...prev,rows:prev.rows.map((r,i)=>i===index?{...r,[key]:value}:r)}:prev);
  const title=kind==='scheme'?'Scheme of Work':'Academic Calendar';
  return <section className="min-w-0 space-y-4 border-t pt-5">
    <h3 className="flex items-center gap-2 font-semibold"><FileText className="size-4 text-primary" />{title}</h3>
    {kind==='scheme'?<>
      <Label className="block space-y-2">Subject<Input aria-label="Scheme subject" list="planner-subjects" value={subject} onChange={e=>setSubject(e.target.value)} /></Label>
      <datalist id="planner-subjects">{[...new Set(data.subjects.map(s=>s.subject_name).concat(data.schemes.map(s=>s.subject)))].map(s=><option key={s} value={s} />)}</datalist>
      <fieldset><legend className="mb-2 text-sm font-medium">Grades covered</legend><div className="grid max-h-36 grid-cols-3 gap-3 overflow-y-auto">
        {candidates.map(g=><Label key={g} className="flex items-center gap-2"><Checkbox checked={grades.includes(g)} onCheckedChange={checked=>setGrades(prev=>checked?[...prev,g]:prev.filter(x=>x!==g))} />{g}</Label>)}
      </div></fieldset>
      <div className="flex gap-2"><Input aria-label="Other grade" placeholder="Other grade" value={gradeText} onChange={e=>setGradeText(e.target.value)} /><Button aria-label="Add grade" title="Add grade" variant="outline" size="icon" disabled={!gradeText.trim()} onClick={()=>{setGrades(prev=>[...new Set([...prev,gradeText.trim()])]);setGradeText('');}}><Plus /></Button></div>
    </>:<Label className="block space-y-2">Academic term<select aria-label="Calendar term" className="planner-select" value={term} onChange={e=>setTerm(e.target.value)}>{data.terms.map(t=><option key={t.id} value={t.id}>{t.term_name}, {t.academic_year}</option>)}<option value="new">Create from document</option></select></Label>}
    <Label className="block rounded-lg border border-dashed bg-muted/20 p-4"><span className="mb-2 flex items-center gap-2 text-sm"><Upload className="size-4" />{file?.name??'Choose PDF or Word · up to 10 MB'}</span><Input aria-label={`${title} file`} type="file" accept=".pdf,.docx" onChange={e=>selectFile(e.target.files?.[0])} disabled={extraction.isPending} /></Label>
    {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button variant="outline" disabled={!file||extraction.isPending||(kind==='scheme'&&(!subject.trim()||!grades.length))} onClick={start}>{extraction.isPending?'Reading document…':'Read and review'}</Button>
    <Dialog open={notice} onOpenChange={setNotice}><DialogContent><DialogHeader><DialogTitle>Document processing</DialogTitle></DialogHeader><p className="text-sm">Your uploaded documents are processed by an AI service to extract the weekly schedule.</p><DialogFooter><Button variant="outline" onClick={()=>setNotice(false)}>Cancel</Button><Button onClick={()=>{localStorage.setItem(`lesson-ai-notice:${userId}`,'yes');setNoticed(true);setNotice(false);extraction.mutate();}}>Continue</Button></DialogFooter></DialogContent></Dialog>
    <Dialog open={!!review} onOpenChange={open=>{if(!open&&!saving) setReview(null);}}><DialogContent className="max-h-[90dvh] w-[96vw] max-w-6xl overflow-y-auto sm:max-w-6xl"><DialogHeader><DialogTitle>Review {title}</DialogTitle></DialogHeader>
      {review?.kind==='calendar'&&<div className="grid gap-3 sm:grid-cols-3">
        <Label className="space-y-2">Term name<Input value={review.term_name} onChange={e=>setReview({...review,term_name:e.target.value})} /></Label>
        <Label className="space-y-2">Academic year<Input value={review.academic_year} onChange={e=>setReview({...review,academic_year:e.target.value})} /></Label>
        <Label className="space-y-2">Save to term<select aria-label="Save to term" className="planner-select" value={term} onChange={e=>setTerm(e.target.value)}>{data.terms.map(t=><option key={t.id} value={t.id}>{t.term_name}, {t.academic_year}</option>)}<option value="new">Create this term</option></select></Label>
      </div>}
      <div className="overflow-x-auto"><table className="planner-table min-w-[900px]"><thead><tr>{(review?.kind==='scheme'?['Grade','Week','Topic','Strand','Sub-strand','Content standard','Performance indicators','Core competencies','Key words','Resources','']:['Week','Start date','End date','Type','Label','']).map((h,i)=><th key={i}>{h}</th>)}</tr></thead><tbody>
        {review?.kind==='scheme'&&review.rows.map((r,i)=><tr key={i} className={!validScheme(r)?'bg-warning/10':''}>
          <td><select className="planner-select" aria-label={`Grade row ${i+1}`} value={r.grade_level} onChange={e=>updateScheme(i,'grade_level',e.target.value)}>{grades.map(g=><option key={g}>{g}</option>)}</select></td>
          <td><Input aria-label={`Week row ${i+1}`} type="number" min={1} value={r.week_number} onChange={e=>updateScheme(i,'week_number',Number(e.target.value))} /></td>
          <td><Input aria-label={`Topic row ${i+1}`} value={r.topic_number??''} onChange={e=>updateScheme(i,'topic_number',e.target.value||null)} /></td>
          {(['strand','sub_strand','content_standard','performance_indicators','core_competencies','key_words','resources'] as const).map(k=><td key={k}><Textarea aria-label={`${k} row ${i+1}`} className="min-w-36" value={Array.isArray(r[k])?(r[k] as string[]).join('\n'):r[k]??''} onChange={e=>updateScheme(i,k,['performance_indicators','key_words','resources'].includes(k)?e.target.value.split('\n'):e.target.value)} /></td>)}
          <td><Button aria-label={`Delete row ${i+1}`} variant="ghost" size="icon" onClick={()=>setReview({...review,rows:review.rows.filter((_,n)=>n!==i)})}><Trash2 /></Button></td>
        </tr>)}
        {review?.kind==='calendar'&&review.rows.map((r,i)=><tr key={i} className={!validWeek(r)?'bg-warning/10':''}>
          <td><Input aria-label={`Week row ${i+1}`} type="number" min={1} value={r.week_number} onChange={e=>updateWeek(i,'week_number',Number(e.target.value))} /></td>
          {(['start_date','end_date'] as const).map(k=><td key={k}><Input aria-label={`${k} row ${i+1}`} type="date" value={r[k]} onChange={e=>updateWeek(i,k,e.target.value)} /></td>)}
          <td><select className="planner-select" aria-label={`Type row ${i+1}`} value={r.week_type} onChange={e=>updateWeek(i,'week_type',e.target.value)}>{weekTypes.map(t=><option key={t}>{t}</option>)}</select></td>
          <td><Input aria-label={`Label row ${i+1}`} value={r.label??''} onChange={e=>updateWeek(i,'label',e.target.value||null)} /></td>
          <td><Button aria-label={`Delete row ${i+1}`} variant="ghost" size="icon" onClick={()=>setReview({...review,rows:review.rows.filter((_,n)=>n!==i)})}><Trash2 /></Button></td>
        </tr>)}
      </tbody></table></div>
      <Button className="w-fit" variant="outline" onClick={()=>setReview(prev=>prev?.kind==='scheme'?{...prev,rows:[...prev.rows,emptyScheme(grades[0]??'')]}:prev?{...prev,rows:[...prev.rows,{...emptyWeek}]}:prev)}><Plus />Add week</Button>
      {!valid&&<p className="text-sm text-warning-foreground">Complete the highlighted fields and keep each grade and week unique.</p>}
      {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
      <DialogFooter><Button variant="outline" disabled={saving} onClick={()=>{setReview(null);setError('');}}>Discard</Button><Button disabled={!valid||saving} onClick={()=>void save()}>{saving?'Saving…':'Confirm and Save'}</Button></DialogFooter>
    </DialogContent></Dialog>
    <ConfirmDialog open={replace} onOpenChange={setReplace} title="Replace this scheme of work?" description="The saved schedule for the selected subject and grades will be replaced. Other grades and existing lesson plans remain unchanged." confirmText="Replace scheme" onConfirm={()=>void save(true)} />
  </section>;
}
