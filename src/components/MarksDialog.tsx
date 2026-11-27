import { ExerciseDetailsFields, emptyDetails, detailsRow, describeDetails, type ExerciseDetails } from './ExerciseDetails';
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
import { ClassTestSelect, useTestChoice } from './ClassTestSelect';
import { loadClassTests, saveTestScores, type TestConflict } from '@/lib/classTestData';
import type { TestEntry } from '@/lib/classTests';
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { toast } from "sonner";
import { safeMsg } from "@/lib/safe-error";
import { Plus, Trash2, Star, Pencil, Check, X } from "lucide-react";
import {
  calculateResult,
  bestEntry,
  missingCategoryMessage,
  CATEGORY_LABEL,
  type Settings as GradingSettings,
  type ScoreEntry as Entry,
} from "@/lib/grading";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

type Props = {
  classId: string;
  studentId: string;
  studentName: string;
  subjectId: string | null;
  open: boolean;
  onClose: () => void;
  settings: GradingSettings;
  onCalculated: () => void;
};

type DBEntry = Entry & { id: string; created_at: string; test_number: number | null; given_on?: string | null; book?: string | null; workbook_page?: string | null };

const CATS: { key: Entry["category"]; label: string }[] = [
  { key: "classwork", label: "Classwork" },
  { key: "class_test", label: "Class Tests" },
  { key: "homework", label: "Homework" },
];

export function MarksDialog({
  classId,
  studentId,
  studentName,
  subjectId,
  open,
  onClose,
  settings,
  onCalculated,
}: Props) {
  const [test, chooseTest] = useTestChoice(classId, subjectId);
  const [classTests, setClassTests] = useState<TestEntry[]>([]);
  const [conflict, setConflict] = useState<TestConflict | null>(null);
  const [editError, setEditError] = useState('');
  const [saving, setSaving] = useState(false);
  const [entries, setEntries] = useState<DBEntry[]>([]);
  const [examScore, setExamScore] = useState<string>("");
  const [examId, setExamId] = useState<string | null>(null);
  const [midtermA, setMidtermA] = useState<string>("");
  const [midtermB, setMidtermB] = useState<string>("");
  const [midtermId, setMidtermId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ id: string; type: "entry" | "exam" | "midterm" } | null>(null);
  const [editing, setEditing] = useState<{ id: string; score: string; total: string; category: Entry["category"]; test_number: number | null } | null>(null);

  // For new entry inputs per category
  const [newScore, setNewScore] = useState<Record<string, string>>({});
  const [newTotal, setNewTotal] = useState<Record<string, string>>({});
  const [newDetails, setNewDetails] = useState<Record<string, ExerciseDetails>>({});

  const load = async () => {
    setLoading(true);
    let q = supabase.from("score_entries").select("*").eq("student_id", studentId).order("created_at");
    if (subjectId) q = q.eq("subject_id", subjectId);
    else q = q.is("subject_id", null);
    const { data } = await q;
    setEntries((data as DBEntry[]) ?? []);
    setClassTests(await loadClassTests(classId, subjectId));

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

    let mq = supabase.from("midterm_scores").select("*").eq("student_id", studentId);
    if (subjectId) mq = mq.eq("subject_id", subjectId);
    else mq = mq.is("subject_id", null);
    const { data: mdata } = await mq.maybeSingle();
    if (mdata) {
      setMidtermA(String(mdata.section_a));
      setMidtermB(String(mdata.section_b));
      setMidtermId(mdata.id);
    } else {
      setMidtermA("");
      setMidtermB("");
      setMidtermId(null);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (open) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, studentId, subjectId]);

  const addEntry = async (cat: Entry["category"], mode: "check" | "replace" = "check") => {
    if (cat === "class_test" && test === null) return;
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
    setSaving(true);
    try {
      const row = { student_id: studentId, subject_id: subjectId, category: cat, score, total_possible: total };
      if (cat === 'class_test' && test !== null) {
        const result = await saveTestScores(subjectId, test, [row], mode);
        if (result.conflicts.length) { setConflict(result.conflicts[0]); return; }
      } else {
        const { error } = await supabase.from('score_entries').insert({ ...row, ...detailsRow(newDetails[cat] ?? emptyDetails()) });
        if (error) throw error;
      }
    } catch (e) { toast.error(safeMsg(e)); return; }
    finally { setSaving(false); }
    setConflict(null);
    onCalculated();
    setNewScore((s) => ({ ...s, [cat]: "" }));
    setNewTotal((s) => ({ ...s, [cat]: "" }));
    setNewDetails((s) => ({ ...s, [cat]: emptyDetails() }));
    toast.success("Score added");
    void load();
  };

  const saveEdit = async () => {
    if (!editing) return;
    const score = parseFloat(editing.score);
    const total = parseFloat(editing.total);
    if (!isFinite(score) || score < 0 || !isFinite(total) || total <= 0 || score > total) {
      toast.error("Enter a valid score not exceeding the total");
      return;
    }
    if (editing.category === 'class_test') {
      if (editing.test_number === null) { setEditError('Select which class test this is.'); return; }
      const existing = entries.find(e => e.id !== editing.id && e.category === 'class_test' && e.test_number === editing.test_number);
      if (existing) { setEditError(`${studentName} already has a score of ${existing.score} out of ${existing.total_possible} for Class Test ${editing.test_number}.`); return; }
    }
    const { error } = await supabase
      .from("score_entries")
      .update({ score, total_possible: total, test_number: editing.category === 'class_test' ? editing.test_number : null })
      .eq("id", editing.id);
    if (error) {
      toast.error(safeMsg(error));
      return;
    }
    toast.success("Entry updated");
    setEditing(null);
    void load();
    onCalculated();
  };

  const deleteEntry = async () => {
    if (!confirmDelete) return;
    if (confirmDelete.type === "entry") {
      const { error } = await supabase.from("score_entries").delete().eq("id", confirmDelete.id);
      if (error) toast.error(safeMsg(error));
      else toast.success("Entry deleted");
    } else if (confirmDelete.type === "exam") {
      const { error } = await supabase.from("exam_scores").delete().eq("id", confirmDelete.id);
      if (error) toast.error(safeMsg(error));
      else {
        toast.success("Exam score deleted");
        setExamId(null);
        setExamScore("");
      }
    } else {
      const { error } = await supabase.from("midterm_scores").delete().eq("id", confirmDelete.id);
      if (error) toast.error(safeMsg(error));
      else {
        toast.success("Midterm score deleted");
        setMidtermId(null);
        setMidtermA("");
        setMidtermB("");
      }
    }
    setConfirmDelete(null);
    onCalculated();
    void load();
  };

  const saveMidterm = async () => {
    const a = parseFloat(midtermA);
    const b = parseFloat(midtermB);
    if (!isFinite(a) || a < 0 || a > 40) {
      toast.error("Section A must be between 0 and 40");
      return;
    }
    if (!isFinite(b) || b < 0 || b > 60) {
      toast.error("Section B must be between 0 and 60");
      return;
    }
    if (midtermId) {
      const { error } = await supabase
        .from("midterm_scores")
        .update({ section_a: a, section_b: b })
        .eq("id", midtermId);
      if (error) {
        toast.error(safeMsg(error));
        return;
      }
    } else {
      const { data, error } = await supabase
        .from("midterm_scores")
        .insert({ student_id: studentId, subject_id: subjectId, section_a: a, section_b: b })
        .select("id")
        .single();
      if (error) {
        toast.error(safeMsg(error));
        return;
      }
      setMidtermId(data.id);
    }
    toast.success(`Midterm saved: ${a + b}/100`);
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
      entries.map((e) => ({ id: e.id, category: e.category, score: e.score, total_possible: e.total_possible })),
      examNum,
      settings,
    );

    if (result.status === "missing") {
      toast.error(missingCategoryMessage(result.missing));
      return;
    }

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

    const { status: _s, hasExam: _h, ...resultFields } = result;
    const payload = {
      student_id: studentId,
      subject_id: subjectId,
      ...resultFields,
      is_outdated: false,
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
    toast.success(
      result.final_grade != null
        ? `Final grade: ${result.final_grade}`
        : `CA calculated. Exam score not yet recorded.`,
    );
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
                const cEntries = entries.filter((e) => e.category === cat.key).sort((a,b) => cat.key === "class_test" ? (a.test_number ?? Infinity) - (b.test_number ?? Infinity) : 0);
                const best = bestEntry(cEntries, cat.key);
                return (
                  <section key={cat.key}>
                    <h4 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground mb-2">
                      {cat.label}
                    </h4>
                    {cEntries.length > 0 && (
                      <div className="space-y-1.5 mb-3">
                        {cEntries.map((e) => {
                          const isBest = best?.id === e.id;
                          return (
                          <div
                            key={e.id}
                            className={
                              "flex flex-wrap gap-2 items-center justify-between rounded px-3 py-2 text-sm transition " +
                              (isBest
                                ? "bg-emerald-500/10 border border-emerald-500/40"
                                : "bg-muted/40 opacity-60")
                            }
                          >
                            <span className="flex flex-wrap items-center gap-2">
                              {isBest && (
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Star className="h-3.5 w-3.5 text-emerald-600 fill-emerald-500" aria-label="Best entry" />
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      This entry was used in the grade calculation as the best score.
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              )}
                              {cat.key === 'class_test' && <span className="rounded border bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">{e.test_number === null ? 'Unlabelled' : `Test ${e.test_number}`}</span>}
                              <span className="font-medium">{e.score}</span>
                              <span className="text-muted-foreground"> / {e.total_possible}</span>
                              <span className="ml-2 text-xs text-muted-foreground">
                                ({((Number(e.score) / Number(e.total_possible)) * 100).toFixed(1)}%)
                              </span>
                              <span className="ml-2 text-xs text-muted-foreground" title={new Date(e.created_at).toLocaleString()}>
                                · Added {new Date(e.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                              </span>
                              {describeDetails(e) && <span className="ml-2 text-xs text-muted-foreground">· {describeDetails(e)}</span>}
                              {isBest && (
                                <span className="ml-2 text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-400 font-semibold">
                                  Best
                                </span>
                              )}
                            </span>
                            <span className="flex items-center">
                              <Button variant="ghost" size="icon" onClick={() => { setEditError(''); setEditing({ id: e.id, score: String(e.score), total: String(e.total_possible), category: e.category, test_number: e.test_number }); }} aria-label="Edit entry"><Pencil className="h-3.5 w-3.5" /></Button>
                              <Button variant="ghost" size="icon" onClick={() => setConfirmDelete({ id: e.id, type: 'entry' })} className="text-destructive" aria-label="Delete entry"><Trash2 className="h-3.5 w-3.5" /></Button>
                            </span>
                          </div>
                          );
                        })}
                      </div>
                    )}
                    {cEntries.length === 0 && (
                      <div className="mb-3 text-xs text-amber-700 dark:text-amber-400">
                        No {CATEGORY_LABEL[cat.key]} entries yet — grade cannot be calculated until at least one is recorded.
                      </div>
                    )}
                    {cat.key === 'class_test' && <div className="mb-3"><ClassTestSelect entries={classTests} value={test} onChange={n => { chooseTest(n); setConflict(null); }} disabled={saving} /></div>}
                    {cat.key === 'class_test' && conflict && <div className="mb-3 space-y-2"><p role="alert" className="text-sm text-warning">{studentName} already has a score of {conflict.score} out of {conflict.total_possible} for Class Test {test}.</p><div className="flex flex-wrap gap-2"><Button disabled={saving} onClick={() => void addEntry('class_test', 'replace')}>Replace existing score</Button><Button variant="outline" onClick={() => setConflict(null)}>Cancel</Button></div></div>}
                    {cat.key !== 'class_test' && <div className="mb-2"><ExerciseDetailsFields value={newDetails[cat.key] ?? emptyDetails()} onChange={v => setNewDetails(s => ({ ...s, [cat.key]: v }))} disabled={saving} /></div>}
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
                      <Button variant="outline" size="sm" disabled={saving || (cat.key === "class_test" && (test === null || conflict !== null))} onClick={() => void addEntry(cat.key)}>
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

              <section>
                <h4 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground mb-2">
                  Midterm Exam (Section A /40 + Section B /60 = 100)
                </h4>
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label className="text-xs text-muted-foreground">Section A (/40)</label>
                    <Input
                      type="number"
                      min={0}
                      max={40}
                      step="0.5"
                      value={midtermA}
                      onChange={(e) => setMidtermA(e.target.value)}
                      placeholder="0–40"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="text-xs text-muted-foreground">Section B (/60)</label>
                    <Input
                      type="number"
                      min={0}
                      max={60}
                      step="0.5"
                      value={midtermB}
                      onChange={(e) => setMidtermB(e.target.value)}
                      placeholder="0–60"
                    />
                  </div>
                  <Button variant="outline" size="sm" onClick={saveMidterm}>
                    Save midterm
                  </Button>
                  {midtermId && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setConfirmDelete({ id: midtermId, type: "midterm" })}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                {(midtermA !== "" || midtermB !== "") && (
                  <div className="text-xs text-muted-foreground mt-2">
                    Total: {((parseFloat(midtermA) || 0) + (parseFloat(midtermB) || 0)).toFixed(1)} / 100
                  </div>
                )}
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

      <Dialog open={editing !== null} onOpenChange={o => { if (!o) setEditing(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Edit Score</DialogTitle><DialogDescription>{studentName}</DialogDescription></DialogHeader>
          {editing && <>
            {editing.category === 'class_test' && <ClassTestSelect entries={classTests} value={editing.test_number} onChange={n => { setEditing({...editing, test_number: n}); setEditError(''); }} />}
            <label className="text-sm">Score<Input type="number" value={editing.score} onChange={e => setEditing({...editing, score: e.target.value})} /></label>
            <label className="text-sm">Total Possible<Input type="number" value={editing.total} onChange={e => setEditing({...editing, total: e.target.value})} /></label>
            {editError && <p role="alert" className="text-sm text-destructive">{editError}</p>}
            <DialogFooter><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button disabled={editing.category === 'class_test' && editing.test_number === null} onClick={() => void saveEdit()}>Save</Button></DialogFooter>
          </>}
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
