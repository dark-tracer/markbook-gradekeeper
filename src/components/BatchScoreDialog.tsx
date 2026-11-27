import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { ExerciseDetailsFields, emptyDetails, detailsRow } from './ExerciseDetails';
import { ClassTestSelect, useTestChoice } from './ClassTestSelect';
import { loadClassTests, saveTestScores } from '@/lib/classTestData';
import type { TestEntry, TestStudent } from '@/lib/classTests';
import { supabase } from '@/integrations/supabase/client';
import { safeMsg } from '@/lib/safe-error';
import { toast } from 'sonner';

export function BatchScoreDialog({ mode, classId, subjectId, subjectName, students, onClose, onDone }: { mode: 'bulk' | 'exercise' | null; classId: string; subjectId: string | null; subjectName: string | null; students: TestStudent[]; onClose: () => void; onDone: () => void }) {
  const [category, setCategory] = useState<'classwork' | 'class_test' | 'homework'>('classwork');
  const [test, chooseTest] = useTestChoice(classId, subjectId);
  const [entries, setEntries] = useState<TestEntry[]>([]);
  const [total, setTotal] = useState('');
  const [scores, setScores] = useState<Record<string,string>>({});
  const [step, setStep] = useState(1);
  const [error, setError] = useState('');
  const [conflicts, setConflicts] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [details, setDetails] = useState(emptyDetails);
  useEffect(() => { if (mode) { setCategory('classwork'); setTotal(''); setScores({}); setStep(1); setError(''); setConflicts(null); setDetails(emptyDetails()); void loadClassTests(classId, subjectId).then(setEntries).catch(e => toast.error(safeMsg(e))); } }, [mode, classId, subjectId]);
  const validSetup = Number(total) > 0 && (category !== 'class_test' || test !== null);
  const save = async (choice: 'check' | 'replace' | 'skip' = 'check') => {
    if (!validSetup) return;
    const rows = students.filter(s => (scores[s.id] ?? '').trim() !== '').map(s => ({student_id:s.id, score:Number(scores[s.id]), total_possible:Number(total)}));
    if (!rows.length) { setError('Enter at least one score.'); return; }
    if (rows.some(r => !Number.isFinite(r.score) || r.score < 0 || r.score > r.total_possible)) { setError('Each score must be between zero and the total possible marks.'); return; }
    setSaving(true); setError('');
    try {
      let count = rows.length;
      if (category === 'class_test' && test !== null) {
        const result = await saveTestScores(subjectId, test, rows, choice);
        if (result.conflicts.length) { setConflicts(result.conflicts.length); return; }
        count = result.saved;
      } else {
        const { error: err } = await supabase.from('score_entries').insert(rows.map(r => ({...r,subject_id:subjectId,category,...detailsRow(details)})));
        if (err) throw err;
      }
      toast.success(`Saved scores for ${count} students.`); onDone(); onClose();
    } catch(e) { setError(safeMsg(e)); } finally { setSaving(false); }
  };
  return <Dialog open={mode !== null} onOpenChange={o => { if (!o && !saving) onClose(); }}><DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
    <DialogHeader><DialogTitle>{mode === 'exercise' ? `Add Exercise — Step ${step}` : 'Bulk Entry'}</DialogTitle><DialogDescription>{subjectName ?? 'Class scores'}</DialogDescription></DialogHeader>
    {(mode === 'bulk' || step === 1) && <div className="space-y-3">
      <Select value={category} onValueChange={v => { setCategory(v as typeof category); setConflicts(null); }} disabled={saving}><SelectTrigger aria-label="Score category"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="classwork">Classwork</SelectItem><SelectItem value="class_test">Class Tests</SelectItem><SelectItem value="homework">Homework</SelectItem></SelectContent></Select>
      <div className="grid sm:grid-cols-2 gap-3"><label className="text-xs text-muted-foreground">Total Possible Marks<Input aria-label="Total Possible Marks" type="number" min="1" value={total} onChange={e => {setTotal(e.target.value); setConflicts(null);}} disabled={saving} /></label>
      {category === 'class_test' && <ClassTestSelect entries={entries} value={test} onChange={n => {chooseTest(n);setConflicts(null);}} disabled={saving} />}</div>
      {category !== 'class_test' && <ExerciseDetailsFields value={details} onChange={setDetails} disabled={saving} />}
    </div>}
    {(mode === 'bulk' || step === 2) && <div className="space-y-2">{students.map(s => <label key={s.id} className="grid grid-cols-[minmax(0,1fr)_6rem] items-center gap-3 text-sm"><span className="break-words">{s.name}</span><Input aria-label={`Score for ${s.name}`} type="number" min="0" max={total} placeholder="—" value={scores[s.id] ?? ''} disabled={saving} onChange={e => {setScores(v => ({...v,[s.id]:e.target.value}));setConflicts(null);}} /></label>)}</div>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {conflicts !== null && <div className="space-y-2"><p role="alert" className="text-sm text-warning">{conflicts} students already have a score for Class Test {test}.</p><Button className="w-full whitespace-normal h-auto" disabled={saving} onClick={() => void save('replace')}>Replace existing scores for those students</Button><Button className="w-full" variant="outline" disabled={saving} onClick={() => void save('skip')}>Skip those students</Button></div>}
    <DialogFooter className="gap-2"><Button variant="outline" disabled={saving} onClick={onClose}>Cancel</Button>{mode === 'exercise' && step === 1 ? <Button disabled={!validSetup} onClick={() => setStep(2)}>Next</Button> : <Button disabled={saving || !validSetup || conflicts !== null} onClick={() => void save()}>{saving ? 'Saving…' : 'Save Scores'}</Button>}</DialogFooter>
  </DialogContent></Dialog>;
}