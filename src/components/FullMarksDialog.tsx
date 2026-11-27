import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { safeMsg } from "@/lib/safe-error";
import { CATEGORY_LABEL, type ScoreEntry } from "@/lib/grading";
import { ExerciseDetailsFields, emptyDetails, detailsRow } from './ExerciseDetails';
import { ClassTestSelect, useTestChoice } from './ClassTestSelect';
import { loadClassTests, saveTestScores } from '@/lib/classTestData';
import type { TestEntry } from '@/lib/classTests';

type Props = {
  open: boolean;
  classId: string;
  category: ScoreEntry["category"] | null;
  studentIds: string[];
  subjectId: string | null;
  subjectLabel?: string | null;
  onClose: () => void;
  onDone: () => void;
};

export function FullMarksDialog({ open, classId, category, studentIds, subjectId, subjectLabel, onClose, onDone }: Props) {
  const [test, chooseTest] = useTestChoice(classId, subjectId);
  const [testEntries, setTestEntries] = useState<TestEntry[]>([]);
  const [conflicts, setConflicts] = useState<number | null>(null);
  const [score, setScore] = useState("");
  const [total, setTotal] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [details, setDetails] = useState(emptyDetails);

  useEffect(() => {
    if (open) {
      setScore("");
      setTotal("");
      setError(null);
      setConflicts(null);
      setDetails(emptyDetails());
      void loadClassTests(classId, subjectId).then(setTestEntries).catch(e => toast.error(safeMsg(e)));
    }
  }, [open, classId, subjectId]);

  const confirm = async (mode: 'check' | 'replace' | 'skip' = 'check') => {
    if (!category) return;
    if (category === 'class_test' && test === null) return;
    const s = parseFloat(score);
    const t = parseFloat(total);
    if (!isFinite(s) || !isFinite(t) || t <= 0 || s < 0) {
      setError("Enter a valid score and total possible.");
      return;
    }
    if (s !== t) {
      setError(
        "Score and total possible must be equal for full marks. If students scored differently, use the exercise entry feature instead.",
      );
      return;
    }
    if (studentIds.length === 0) {
      setError("There are no students in this class.");
      return;
    }
    setSaving(true);
    const rows = studentIds.map((id) => ({
      student_id: id,
      subject_id: subjectId,
      category,
      score: s,
      total_possible: t,
    }));
    try {
      let count = rows.length;
      if (category === 'class_test' && test !== null) {
        const result = await saveTestScores(subjectId, test, rows, mode);
        if (result.conflicts.length) { setConflicts(result.conflicts.length); return; }
        count = result.saved;
      } else {
        const { error: err } = await supabase.from('score_entries').insert(rows.map(r => ({ ...r, ...detailsRow(details) })));
        if (err) throw err;
      }
      toast.success(`Full marks assigned to ${count} students.`);
      onDone(); onClose();
    } catch (e) { toast.error(safeMsg(e)); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Full Marks — {category ? CATEGORY_LABEL[category] : ""}</DialogTitle>
          <DialogDescription>
            Every student{subjectLabel ? ` in ${subjectLabel}` : ""} gets the same entry. You can edit any one student
            afterwards.
          </DialogDescription>
        </DialogHeader>
        {category === 'class_test' && <ClassTestSelect entries={testEntries} value={test} onChange={n => { chooseTest(n); setConflicts(null); }} disabled={saving} />}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-muted-foreground">Score</label>
            <Input type="number" min={0} step="0.5" value={score} onChange={(e) => { setScore(e.target.value); setError(null); }} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Total Possible</label>
            <Input type="number" min={1} step="0.5" value={total} onChange={(e) => { setTotal(e.target.value); setError(null); }} />
          </div>
        </div>
        {category !== 'class_test' && <ExerciseDetailsFields value={details} onChange={setDetails} disabled={saving} />}
        {error && <p className="text-sm text-destructive">{error}</p>}
        {conflicts !== null && <div className="space-y-2"><p role="alert" className="text-sm text-warning">{conflicts} students already have a score for Class Test {test}.</p>
          <Button className="w-full whitespace-normal h-auto" disabled={saving} onClick={() => void confirm('replace')}>Replace existing scores for those students</Button>
          <Button className="w-full" variant="outline" disabled={saving} onClick={() => void confirm('skip')}>Skip those students</Button>
        </div>}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => void confirm()} disabled={saving || conflicts !== null || (category === 'class_test' && test === null)} className="whitespace-normal h-auto">
            {saving ? "Assigning…" : "Assign Full Marks to All Students"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
