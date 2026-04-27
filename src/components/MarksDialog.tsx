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
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { toast } from "sonner";
import { safeMsg } from "@/lib/safe-error";
import { Plus, Trash2 } from "lucide-react";
import { calculateResult, type Settings as GradingSettings, type ScoreEntry as Entry } from "@/lib/grading";

type Props = {
  studentId: string;
  studentName: string;
  subjectId: string | null;
  open: boolean;
  onClose: () => void;
  settings: GradingSettings;
  onCalculated: () => void;
};

type DBEntry = Entry & { id: string; created_at: string };

const CATS: { key: Entry["category"]; label: string }[] = [
  { key: "classwork", label: "Classwork" },
  { key: "class_test", label: "Class Tests" },
  { key: "homework", label: "Homework" },
];

export function MarksDialog({
  studentId,
  studentName,
  subjectId,
  open,
  onClose,
  settings,
  onCalculated,
}: Props) {
  const [entries, setEntries] = useState<DBEntry[]>([]);
  const [examScore, setExamScore] = useState<string>("");
  const [examId, setExamId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ id: string; type: "entry" | "exam" } | null>(null);

  // For new entry inputs per category
  const [newScore, setNewScore] = useState<Record<string, string>>({});
  const [newTotal, setNewTotal] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    let q = supabase.from("score_entries").select("*").eq("student_id", studentId).order("created_at");
    if (subjectId) q = q.eq("subject_id", subjectId);
    else q = q.is("subject_id", null);
    const { data } = await q;
    setEntries((data as DBEntry[]) ?? []);

    let eq = supabase.from("exam_scores").select("*").eq("student_id", studentId);
    if (subjectId) eq = eq.eq("subject_id", subjectId);
    else eq = eq.is("subject_id", null);
    const { data: edata } = await eq.maybeSingle();
    if (edata) {
      setExamScore(String(edata.score));
      setExamId(edata.id);
    } else {
      setExamScore("");
      setExamId(null);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (open) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, studentId, subjectId]);

  const addEntry = async (cat: Entry["category"]) => {
    const score = parseFloat(newScore[cat] ?? "");
    const total = parseFloat(newTotal[cat] ?? "");
    if (!isFinite(score) || score < 0) {
      toast.error("Enter a valid score");
      return;
    }
    if (!isFinite(total) || total <= 0) {
      toast.error("Enter a valid total");
      return;
    }
    if (score > total) {
      toast.error("Score cannot exceed total");
      return;
    }
    const { error } = await supabase.from("score_entries").insert({
      student_id: studentId,
      subject_id: subjectId,
      category: cat,
      score,
      total_possible: total,
    });
    if (error) {
      toast.error(safeMsg(error));
      return;
    }
    setNewScore((s) => ({ ...s, [cat]: "" }));
    setNewTotal((s) => ({ ...s, [cat]: "" }));
    toast.success("Score added");
    void load();
  };

  const deleteEntry = async () => {
    if (!confirmDelete) return;
    if (confirmDelete.type === "entry") {
      const { error } = await supabase.from("score_entries").delete().eq("id", confirmDelete.id);
      if (error) toast.error(safeMsg(error));
      else toast.success("Entry deleted");
    } else {
      const { error } = await supabase.from("exam_scores").delete().eq("id", confirmDelete.id);
      if (error) toast.error(safeMsg(error));
      else {
        toast.success("Exam score deleted");
        setExamId(null);
        setExamScore("");
      }
    }
    setConfirmDelete(null);
    void load();
  };

  const saveExam = async () => {
    const score = parseFloat(examScore);
    if (!isFinite(score) || score < 0 || score > 100) {
      toast.error("Exam score must be between 0 and 100");
      return;
    }
    if (examId) {
      const { error } = await supabase.from("exam_scores").update({ score }).eq("id", examId);
      if (error) {
        toast.error(safeMsg(error));
        return;
      }
    } else {
      const { data, error } = await supabase
        .from("exam_scores")
        .insert({ student_id: studentId, subject_id: subjectId, score })
        .select("id")
        .single();
      if (error) {
        toast.error(safeMsg(error));
        return;
      }
      setExamId(data.id);
    }
    toast.success("Exam score saved");
  };

  const calculate = async () => {
    const examNum = examScore.trim() === "" ? null : parseFloat(examScore);
    const result = calculateResult(
      entries.map((e) => ({ category: e.category, score: e.score, total_possible: e.total_possible })),
      examNum,
      settings,
    );

    // Upsert
    const { data: existing } = subjectId
      ? await supabase
          .from("calculated_results")
          .select("id")
          .eq("student_id", studentId)
          .eq("subject_id", subjectId)
          .maybeSingle()
      : await supabase
          .from("calculated_results")
          .select("id")
          .eq("student_id", studentId)
          .is("subject_id", null)
          .maybeSingle();

    const payload = {
      student_id: studentId,
      subject_id: subjectId,
      ...result,
      calculated_at: new Date().toISOString(),
    };
    if (existing) {
      const { error } = await supabase.from("calculated_results").update(payload).eq("id", existing.id);
      if (error) {
        toast.error(safeMsg(error));
        return;
      }
    } else {
      const { error } = await supabase.from("calculated_results").insert(payload);
      if (error) {
        toast.error(safeMsg(error));
        return;
      }
    }
    toast.success(`Final grade: ${result.final_grade}`);
    onCalculated();
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Marks for {studentName}</DialogTitle>
            <DialogDescription>
              Add multiple entries per category. Click Calculate when ready.
            </DialogDescription>
          </DialogHeader>

          {loading ? (
            <div className="text-muted-foreground py-6">Loading…</div>
          ) : (
            <div className="space-y-6">
              {CATS.map((cat) => {
                const cEntries = entries.filter((e) => e.category === cat.key);
                return (
                  <section key={cat.key}>
                    <h4 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground mb-2">
                      {cat.label}
                    </h4>
                    {cEntries.length > 0 && (
                      <div className="space-y-1.5 mb-3">
                        {cEntries.map((e) => (
                          <div
                            key={e.id}
                            className="flex items-center justify-between bg-muted/40 rounded px-3 py-2 text-sm"
                          >
                            <span>
                              <span className="font-medium">{e.score}</span>
                              <span className="text-muted-foreground"> / {e.total_possible}</span>
                              <span className="ml-3 text-xs text-muted-foreground">
                                ({((Number(e.score) / Number(e.total_possible)) * 100).toFixed(1)}%)
                              </span>
                            </span>
                            <button
                              onClick={() => setConfirmDelete({ id: e.id, type: "entry" })}
                              className="text-destructive hover:bg-destructive/10 p-1 rounded"
                              aria-label="Delete entry"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex items-end gap-2">
                      <div className="flex-1">
                        <label className="text-xs text-muted-foreground">Score</label>
                        <Input
                          type="number"
                          min={0}
                          step="0.5"
                          value={newScore[cat.key] ?? ""}
                          onChange={(e) => setNewScore((s) => ({ ...s, [cat.key]: e.target.value }))}
                        />
                      </div>
                      <div className="flex-1">
                        <label className="text-xs text-muted-foreground">Out of</label>
                        <Input
                          type="number"
                          min={1}
                          step="0.5"
                          value={newTotal[cat.key] ?? ""}
                          onChange={(e) => setNewTotal((s) => ({ ...s, [cat.key]: e.target.value }))}
                        />
                      </div>
                      <Button variant="outline" size="sm" onClick={() => addEntry(cat.key)}>
                        <Plus className="h-4 w-4" /> Add
                      </Button>
                    </div>
                  </section>
                );
              })}

              <section>
                <h4 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground mb-2">
                  Exam (out of 100)
                </h4>
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      value={examScore}
                      onChange={(e) => setExamScore(e.target.value)}
                      placeholder="0–100"
                    />
                  </div>
                  <Button variant="outline" size="sm" onClick={saveExam}>
                    Save exam
                  </Button>
                  {examId && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setConfirmDelete({ id: examId, type: "exam" })}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </section>
            </div>
          )}

          <DialogFooter className="mt-2 gap-2 flex-row">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button onClick={calculate} className="ml-auto">
              Calculate Averages
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(o) => !o && setConfirmDelete(null)}
        title="Delete this entry?"
        description="This score entry will be permanently removed."
        onConfirm={deleteEntry}
      />
    </>
  );
}
