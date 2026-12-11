import { useEffect, useState } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Check, LoaderCircle, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { defaultSubjectMapping, moveBlockedReason, moveDetailsSchema, normalizeSubject, validSubjectMapping, type MoveDetails, type TargetSubject } from "@/lib/studentMove";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type TargetClass = { id: string; name: string; grade_level: string | null; stream: string | null; term_id: string | null; marks_locked: boolean; term: string; students: number };
export function useMoveAvailability(sourceId: string, sourceName: string, locked: boolean) {
  const { user } = useAuth();
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    if (!sourceId || !user) return;
    let live = true;
    void supabase.from("classes").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_archived", false).neq("id", sourceId).then(({ count: total, error }) => { if (live) setCount(error ? null : total ?? 0); });
    return () => { live = false; };
  }, [sourceId, user?.id]);
  return count === null ? "Checking available classes…" : moveBlockedReason(sourceName, locked, count);
}

export function MoveStudentDialog({ student, sourceId, onClose, onMoved }: {
  student: { id: string; name: string }; sourceId: string; onClose: () => void;
  onMoved: (targetId: string, mapping: Record<string, string>) => void | Promise<void>;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [details, setDetails] = useState<MoveDetails | null>(null);
  const [classes, setClasses] = useState<TargetClass[]>([]);
  const [target, setTarget] = useState<TargetClass | null>(null);
  const [subjects, setSubjects] = useState<TargetSubject[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [duplicate, setDuplicate] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!user) return;
    let live = true;
    void (async () => {
      try {
        const [info, options] = await Promise.all([
          supabase.rpc("student_move_details", { _student_id: student.id }),
          supabase.from("classes").select("id,name,grade_level,stream,term_id,marks_locked,academic_terms(term_name,academic_year),students(count)").eq("user_id", user.id).eq("is_archived", false).neq("id", sourceId).order("name"),
        ]);
        if (info.error || options.error) throw new Error("load");
        const parsed = moveDetailsSchema.parse(info.data);
        if (parsed.source.id !== sourceId) throw new Error("moved");
        if (!live) return;
        setDetails(parsed);
        setClasses((options.data ?? []).map((row) => ({ ...row, students: row.students[0]?.count ?? 0, term: row.academic_terms ? `${row.academic_terms.term_name}, ${row.academic_terms.academic_year}` : "Term not set" })));
      } catch { if (live) setError("Could not load this student’s move details. Refresh and try again."); }
      finally { if (live) setLoading(false); }
    })();
    return () => { live = false; };
  }, [student.id, sourceId, user?.id]);

  const review = async () => {
    if (!target || !details) return;
    setBusy(true); setError("");
    const [subs, names] = await Promise.all([
      supabase.from("class_subjects").select("id,subject_name").eq("class_id", target.id).order("subject_name"),
      supabase.from("students").select("name").eq("class_id", target.id),
    ]);
    setBusy(false);
    if (subs.error || names.error) return setError("Could not load the target class. Please try again.");
    setSubjects(subs.data ?? []);
    setMapping(defaultSubjectMapping(details.subjects, subs.data ?? []));
    setDuplicate((names.data ?? []).some((row) => normalizeSubject(row.name) === normalizeSubject(student.name)));
    setStep(2);
  };

  const move = async () => {
    if (!target || !details || !validSubjectMapping(details.subjects, subjects, mapping)) return;
    setBusy(true); setError("");
    const subjectMap = Object.fromEntries(details.subjects.map((subject) => [subject.id, mapping[subject.id] === "new" ? { create: true } : { target_id: mapping[subject.id] ?? "" }]));
    const result = await supabase.rpc("move_student", { _student_id: student.id, _target_class_id: target.id, _subject_mapping: { source_class_id: sourceId, subjects: subjectMap } });
    if (result.error) {
      setBusy(false);
      const message = result.error.message.includes("STUDENT_MOVED") ? `This student is no longer in ${details.source.name}. Refresh and try again.` : "Move failed. Nothing was changed. Please try again.";
      setError(message); toast.error(message); return;
    }
    const data = result.data as { records: number; mapping: Record<string, string> };
    // A successful transaction must never be reported as a failed move if refresh fails.
    toast.success(`${student.name} moved to ${target.name}. ${data.records} records moved.`, { action: { label: `Open ${target.name}`, onClick: () => { void navigate({ to: "/class/$classId", params: { classId: target.id } }); } } });
    window.dispatchEvent(new Event("markbook:activity-changed"));
    void queryClient.invalidateQueries();
    void router.invalidate();
    try { await onMoved(target.id, data.mapping); } catch { toast.warning("Student moved successfully. Refresh to see the updated class."); } finally { setBusy(false); onClose(); }
  };

  const ready = details && validSubjectMapping(details.subjects, subjects, mapping);
  return <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
    <DialogContent onEscapeKeyDown={(event) => { if (busy) event.preventDefault(); }} onPointerDownOutside={(event) => { if (busy) event.preventDefault(); }} className={`flex h-dvh max-h-dvh flex-col overflow-hidden rounded-none sm:h-auto sm:max-h-[90dvh] sm:max-w-2xl sm:rounded-lg ${busy ? "[&>button]:pointer-events-none [&>button]:opacity-40" : ""}`}>
      <DialogHeader><DialogTitle className="break-words pr-6 leading-6">Move {student.name}</DialogTitle><DialogDescription>Current class: {details?.source.name ?? "Loading…"}</DialogDescription></DialogHeader>
      <ol className="flex gap-4 border-b pb-3 text-sm" aria-label="Move steps"><li className={step === 1 ? "font-semibold text-primary" : "text-muted-foreground"}>1. Choose class</li><li className={step === 2 ? "font-semibold text-primary" : "text-muted-foreground"}>2. Review and confirm</li></ol>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        {loading ? <p className="text-sm text-muted-foreground">Loading classes and records…</p> : step === 1 ? <>
          <div className="relative"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Search target classes" className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search classes" /></div>
          <div className="space-y-2">{classes.filter((row) => normalizeSubject(row.name).includes(normalizeSubject(search))).map((row) => <Button key={row.id} variant="outline" disabled={row.marks_locked} onClick={() => setTarget(row)} aria-pressed={target?.id === row.id} className={`h-auto w-full justify-between whitespace-normal px-4 py-3 text-left ${target?.id === row.id ? "border-primary bg-primary/10" : ""}`}><span className="min-w-0"><span className="block break-words font-semibold">{row.name}</span><span className="mt-1 block text-xs text-muted-foreground">{[row.grade_level, row.stream].filter(Boolean).join(" · ")}{row.grade_level || row.stream ? " · " : ""}{row.term} · {row.students} students</span></span>{row.marks_locked ? <span className="shrink-0 text-xs">Marks locked</span> : target?.id === row.id ? <Check className="size-4 text-primary" /> : null}</Button>)}{classes.length === 0 && <p className="text-sm text-muted-foreground">Create another class to move students.</p>}</div>
        </> : details && target ? <>
          <p className="flex flex-wrap items-center gap-2 text-sm font-medium">{details.source.name}<ArrowRight className="size-4" />{target.name}</p>
          <section aria-label="Records to move" className="rounded-md border bg-muted/30 p-4"><h3 className="font-semibold">What will move</h3><dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">{Object.entries({ "Classwork entries": details.counts.classwork, "Homework entries": details.counts.homework, "Class test entries": details.counts.class_test, "Exam scores": details.counts.exams, "Calculated grades": details.counts.grades, "Score history": details.counts.history, "Midterm scores": details.counts.midterms }).map(([name, count]) => <div key={name} className="flex justify-between gap-2"><dt>{name}</dt><dd className="font-semibold tabular-nums">{count}</dd></div>)}</dl></section>
          {details.subjects.length > 0 && <section><h3 className="mb-2 font-semibold">Subjects</h3><div className="divide-y rounded-md border">{details.subjects.map((subject) => {
            const matched = subjects.find((item) => item.id === mapping[subject.id] && normalizeSubject(item.subject_name) === normalizeSubject(subject.name));
            return <div key={subject.id} className="grid gap-2 p-3 sm:grid-cols-[1fr_auto_1.3fr] sm:items-center"><div><p className="break-words text-sm font-medium">{subject.name}</p><p className="text-xs text-muted-foreground">{subject.records} records</p></div><ArrowRight className="hidden size-4 text-muted-foreground sm:block" /><div><select aria-label={`Target subject for ${subject.name}`} className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm" value={mapping[subject.id] ?? ""} onChange={(event) => setMapping((previous) => ({ ...previous, [subject.id]: event.target.value }))}><option value="new">Create '{subject.name}' in {target.name}</option>{subjects.map((item) => { const taken = details.subjects.some((other) => other.id !== subject.id && (mapping[other.id] === item.id || mapping[other.id] === "new" && normalizeSubject(other.name) === normalizeSubject(item.subject_name))); return <option key={item.id} value={item.id} disabled={taken}>{item.subject_name}{taken ? " — Already selected" : ""}</option>; })}</select><p className="mt-1 text-xs text-muted-foreground">{mapping[subject.id] === "new" ? "New subject" : matched ? "Matched" : "Selected"}</p></div></div>;
          })}</div>{!ready && <p role="alert" className="mt-2 text-sm text-destructive">Choose a different target subject for each source subject.</p>}</section>}
          {duplicate && <p className="rounded-md bg-warning/10 p-3 text-sm text-warning-foreground">A student named {student.name} is already in {target.name}. You can still move this student.</p>}
          {details.source.term_id !== target.term_id && <p className="rounded-md bg-warning/10 p-3 text-sm text-warning-foreground">{target.name} belongs to {target.term}. The records keep their original dates but will now count in {target.term}'s reports.</p>}
          {details.tests.length > 0 && <p className="rounded-md bg-primary/10 p-3 text-sm">Class test numbers are copied as they are. Check that {details.tests.map((n) => `Test ${n}`).join(", ")} in {target.name} is the same test.</p>}
        </> : null}
        {details?.source.marks_locked && <p role="alert" className="text-sm text-destructive">Unlock marks in {details.source.name} to move students.</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
      <DialogFooter className="gap-2 border-t pt-4 sm:gap-0">{step === 2 && <Button variant="outline" disabled={busy} onClick={() => setStep(1)}>Back</Button>}<Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>{step === 1 ? <Button disabled={!target || loading || busy || !!details?.source.marks_locked} onClick={() => void review()}>Next<ArrowRight className="size-4" /></Button> : <Button className="h-auto min-h-9 whitespace-normal break-words" disabled={!ready || busy} onClick={() => void move()}>{busy ? <><LoaderCircle className="size-4 animate-spin" />Moving…</> : <>Move {student.name}<ArrowRight className="size-4" /></>}</Button>}</DialogFooter>
    </DialogContent>
  </Dialog>;
}