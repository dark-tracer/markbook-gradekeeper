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

type Props = {
  open: boolean;
  category: ScoreEntry["category"] | null;
  studentIds: string[];
  subjectId: string | null;
  subjectLabel?: string | null;
  onClose: () => void;
  onDone: () => void;
};

export function FullMarksDialog({ open, category, studentIds, subjectId, subjectLabel, onClose, onDone }: Props) {
  const [score, setScore] = useState("");
  const [total, setTotal] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setScore("");
      setTotal("");
      setError(null);
    }
  }, [open]);

  const confirm = async () => {
    if (!category) return;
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
    const { error: err } = await supabase.from("score_entries").insert(rows);
    setSaving(false);
    if (err) {
      toast.error(safeMsg(err));
      return;
    }
    toast.success(`Full marks assigned to ${studentIds.length} students.`);
    onDone();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Full Marks — {category ? CATEGORY_LABEL[category] : ""}</DialogTitle>
          <DialogDescription>
            Every student{subjectLabel ? ` in ${subjectLabel}` : ""} gets the same entry. You can edit any one student
            afterwards.
          </DialogDescription>
        </DialogHeader>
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
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={confirm} disabled={saving}>
            {saving ? "Assigning…" : "Assign Full Marks to All Students"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
