import { useEffect, useState } from 'react';
import { Download, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { ClassTestSelect } from './ClassTestSelect';
import { loadClassTests } from '@/lib/classTestData';
import { classTestCsv, classTestFilename, groupUnlabelled, labelConflicts, type TestEntry, type TestStudent } from '@/lib/classTests';
import { deliverFile } from '@/lib/download';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { safeMsg } from '@/lib/safe-error';

export function ClassTestTools({ classId, className, subjectId, subjectName, students, revision, onDone, locked = false }: { classId: string; className: string; subjectId: string | null; subjectName: string | null; students: TestStudent[]; revision: unknown; onDone: () => void; locked?: boolean }) {
  const [entries, setEntries] = useState<TestEntry[]>([]);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [labelOpen, setLabelOpen] = useState(false);
  const [selected, setSelected] = useState('');
  const [includeMissing, setIncludeMissing] = useState(true);
  const [choices, setChoices] = useState<Record<string, number>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { let active = true; loadClassTests(classId, subjectId).then(rows => { if (active) setEntries(rows); }).catch(e => toast.error(safeMsg(e))); return () => { active = false; }; }, [classId, subjectId, revision]);
  const groups = groupUnlabelled(entries);
  const unlabelled = entries.filter(e => e.test_number === null).length;
  const tests = [...new Set(entries.map(e => e.test_number))].sort((a,b) => (a ?? Infinity) - (b ?? Infinity));
  const download = () => {
    if (!selected) return;
    const test = selected === 'unlabelled' ? null : Number(selected);
    const { csv, count } = classTestCsv(students, entries, test, includeMissing);
    const filename = classTestFilename(className, subjectName, test, new Date().toISOString().slice(0,10));
    void deliverFile(new Blob([csv], { type: 'text/csv;charset=utf-8' }), filename).then(() => {
      toast.success(`Downloaded Class Test ${test ?? 'Unlabelled'} scores for ${count} students.`); setDownloadOpen(false);
    }).catch(e => toast.error(safeMsg(e)));
  };
  const applyLabels = async () => {
    const labels = groups.flatMap(g => choices[g.key] ? g.rows.map(e => ({ id: e.id, test_number: choices[g.key] })) : []);
    const conflict = labelConflicts(entries, labels)[0];
    if (conflict) { setError(`${conflict.count} students already have a score for Class Test ${conflict.number}. Choose a different test number.`); return; }
    setSaving(true); setError('');
    const { error: err } = await supabase.rpc('label_class_test_scores', { _labels: labels });
    setSaving(false);
    if (err) { setError(err.code === '23505' ? 'A student already has a score for this test. Choose a different test number.' : safeMsg(err)); return; }
    setEntries(await loadClassTests(classId, subjectId)); setLabelOpen(false); onDone(); toast.success('Test labels updated');
  };
  return <>
    <div className="mt-4 flex flex-wrap gap-2">
      <span title={!entries.length ? 'No class test scores recorded yet.' : undefined}>
        <Button variant="outline" size="sm" disabled={!entries.length} onClick={() => { setSelected(''); setIncludeMissing(true); setDownloadOpen(true); }}><Download className="h-4 w-4" /> Download Class Test CSV</Button>
      </span>
    </div>
    {unlabelled > 0 && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-warning/50 bg-warning/10 p-3 text-sm">
      <p>{unlabelled} class test entries are not labelled. Label them so you can download each test separately.</p>
      <Button size="sm" variant="outline" disabled={locked} onClick={() => { setChoices({}); setError(''); setLabelOpen(true); }}>Label Now</Button>
    </div>}
    <Dialog open={downloadOpen} onOpenChange={setDownloadOpen}><DialogContent className="max-h-[90vh] overflow-y-auto">
      <DialogHeader><DialogTitle>Download Class Test Scores</DialogTitle><DialogDescription>{subjectName ? `This download covers ${subjectName} only.` : className}</DialogDescription></DialogHeader>
      <Select value={selected} onValueChange={setSelected}><SelectTrigger aria-label="Choose test to download"><SelectValue placeholder="Choose one test" /></SelectTrigger><SelectContent>{tests.map(test => {
        const count = new Set(entries.filter(e => e.test_number === test).map(e => e.student_id)).size;
        return <SelectItem key={test ?? 'unlabelled'} value={test === null ? 'unlabelled' : String(test)}>{test === null ? 'Unlabelled' : `Class Test ${test}`}, {count} of {students.length} students scored</SelectItem>;
      })}</SelectContent></Select>
      <label className="flex items-start gap-2 text-sm"><Checkbox checked={includeMissing} onCheckedChange={v => setIncludeMissing(v === true)} /> Include students without a score for this test.</label>
      <DialogFooter className="gap-2"><Button variant="outline" onClick={() => setDownloadOpen(false)}>Cancel</Button><Button disabled={!selected} onClick={download}><Download className="h-4 w-4" />Download</Button></DialogFooter>
    </DialogContent></Dialog>
    <Dialog open={labelOpen} onOpenChange={setLabelOpen}><DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
      <DialogHeader><DialogTitle>Label Class Tests</DialogTitle><DialogDescription>{subjectName ?? className}</DialogDescription></DialogHeader>
      {groups.map(g => <section key={g.key} className="border-b pb-3 space-y-2">
        <details><summary className="flex items-center gap-2 cursor-pointer text-sm"><ChevronDown className="h-4 w-4" />Added {new Date(g.rows[0].created_at).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})}, out of {g.rows[0].total_possible}, {new Set(g.rows.map(e => e.student_id)).size} students</summary>
          <ul className="pl-6 pt-2 space-y-1 text-sm">{g.rows.map(e => <li key={e.id}>{students.find(s => s.id === e.student_id)?.name}: {e.score} / {e.total_possible}</li>)}</ul>
        </details>
        <ClassTestSelect entries={[...entries, ...Object.values(choices).map(test_number => ({test_number}))]} value={choices[g.key] ?? null} onChange={n => { setChoices(c => ({...c,[g.key]: n})); setError(''); }} />
      </section>)}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <DialogFooter className="gap-2"><Button variant="outline" onClick={() => setLabelOpen(false)}>Cancel</Button><Button disabled={locked || saving || !Object.keys(choices).length} onClick={() => void applyLabels()}>{saving ? 'Saving…' : 'Apply Labels'}</Button></DialogFooter>
    </DialogContent></Dialog>
  </>;
}