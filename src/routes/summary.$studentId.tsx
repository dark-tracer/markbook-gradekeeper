import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { Navigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { Sonner } from "@/components/Sonner";
import { Printer, ArrowLeft } from "lucide-react";
import { calculateResult, bestEntry, gradeColorClass, beceGrade, beceColorClass, missingCategoryMessage, type Settings as GradingSettings, DEFAULT_SETTINGS } from "@/lib/grading";
import { Star } from "lucide-react";
import { ArrowRight } from "lucide-react";
import { MoveStudentDialog, useMoveAvailability } from "@/components/MoveStudentDialog";

type SearchParams = { subject?: string };

export const Route = createFileRoute("/summary/$studentId")({
  head: () => ({ meta: [{ title: 'Student Summary | MarkBook' }, { name: "description", content: 'View and print an individual student grade summary.' }, { property: "og:title", content: 'Student Summary | MarkBook' }, { property: "og:description", content: 'View and print an individual student grade summary.' }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  validateSearch: (search: Record<string, unknown>): SearchParams => ({
    subject: typeof search.subject === "string" ? search.subject : undefined,
  }),
  component: SummaryPage,
});

type ScoreEntry = { id: string; category: "classwork" | "class_test" | "homework"; score: number; total_possible: number };

function SummaryPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const { studentId } = Route.useParams();
  const { subject: subjectId } = Route.useSearch();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [studentName, setStudentName] = useState("");
  const [className, setClassName] = useState("");
  const [classId, setClassId] = useState("");
  const [marksLocked, setMarksLocked] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const moveReason = useMoveAvailability(classId, className, marksLocked);
  const [subjectName, setSubjectName] = useState<string | null>(null);
  const [entries, setEntries] = useState<ScoreEntry[]>([]);
  const [examScore, setExamScore] = useState<number | null>(null);
  const [midterm, setMidterm] = useState<{ a: number; b: number } | null>(null);
  const [settings, setSettings] = useState<GradingSettings>(DEFAULT_SETTINGS);
  const [remarks, setRemarks] = useState("");
  const [term, setTerm] = useState<{ term_name: string; academic_year: string } | null>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      const { data: stud } = await supabase
        .from("students")
        .select("id, name, class_id, classes(name, term_id, marks_locked)")
        .eq("id", studentId)
        .maybeSingle();
      if (stud) {
        setStudentName(stud.name);
        setClassId(stud.class_id);
        setMarksLocked(stud.classes?.marks_locked ?? false);
        setClassName((stud as any).classes?.name ?? "");
        const termId = (stud as any).classes?.term_id ?? null;
        if (termId) {
          const { data: t } = await supabase
            .from("academic_terms")
            .select("term_name, academic_year")
            .eq("id", termId)
            .maybeSingle();
          setTerm(t ?? null);
        } else {
          setTerm(null);
        }
      }

      if (subjectId) {
        const { data: sub } = await supabase
          .from("class_subjects")
          .select("subject_name")
          .eq("id", subjectId)
          .maybeSingle();
        setSubjectName(sub?.subject_name ?? null);
      }

      let eq = supabase.from("score_entries").select("*").eq("student_id", studentId).order("created_at");
      if (subjectId) eq = eq.eq("subject_id", subjectId);
      else eq = eq.is("subject_id", null);
      const { data: es } = await eq;
      setEntries((es as ScoreEntry[]) ?? []);

      let xq = supabase.from("exam_scores").select("score").eq("student_id", studentId);
      if (subjectId) xq = xq.eq("subject_id", subjectId);
      else xq = xq.is("subject_id", null);
      const { data: xs } = await xq.maybeSingle();
      setExamScore(xs ? Number(xs.score) : null);

      let mq = supabase.from("midterm_scores").select("section_a, section_b").eq("student_id", studentId);
      if (subjectId) mq = mq.eq("subject_id", subjectId);
      else mq = mq.is("subject_id", null);
      const { data: ms } = await mq.maybeSingle();
      setMidterm(ms ? { a: Number(ms.section_a), b: Number(ms.section_b) } : null);

      const { data: sett } = await supabase.from("settings").select("*").eq("user_id", user.id).maybeSingle();
      if (sett) {
        setSettings({
          classwork_weight: Number(sett.classwork_weight),
          classtest_weight: Number(sett.classtest_weight),
          homework_weight: Number(sett.homework_weight),
          ca_percentage: Number(sett.ca_percentage),
          exam_percentage: Number(sett.exam_percentage),
        });
      }
      setLoading(false);
    })();
  }, [user, studentId, subjectId, revision]);

  if (authLoading) return null;
  if (!user) return <Navigate to="/login" />;
  if (!profile) return <Navigate to="/role-selection" />;
  if (loading) return <div className="p-10 text-muted-foreground">Loading…</div>;

  const result = calculateResult(
    entries.map((e) => ({ id: e.id, category: e.category, score: e.score, total_possible: e.total_possible })),
    examScore,
    settings,
  );

  const isMissing = result.status === "missing";
  const cats: { key: ScoreEntry["category"]; label: string; weight: number; converted: number | null }[] = [
    { key: "classwork", label: "Classwork", weight: settings.classwork_weight, converted: result.status === "ok" ? result.classwork_converted : null },
    { key: "class_test", label: "Class Tests", weight: settings.classtest_weight, converted: result.status === "ok" ? result.classtest_converted : null },
    { key: "homework", label: "Homework", weight: settings.homework_weight, converted: result.status === "ok" ? result.homework_converted : null },
  ];

  const bestIds: Record<ScoreEntry["category"], string | null> = {
    classwork: result.status === "ok" ? result.best_classwork_entry_id : (bestEntry(entries, "classwork")?.id ?? null),
    class_test: result.status === "ok" ? result.best_classtest_entry_id : (bestEntry(entries, "class_test")?.id ?? null),
    homework: result.status === "ok" ? result.best_homework_entry_id : (bestEntry(entries, "homework")?.id ?? null),
  };

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Toolbar */}
      <div className="no-print sticky top-0 bg-card border-b px-6 py-3 flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={() => navigate({ to: "/dashboard" })}>
          <ArrowLeft className="h-4 w-4 mr-1.5" /> Back
        </Button>
        <div className="flex flex-wrap justify-end gap-2"><span title={moveReason ?? undefined}><Button variant="outline" disabled={!!moveReason} onClick={() => setMoveOpen(true)}><ArrowRight className="size-4" />Move to another class</Button></span>
        <Button onClick={() => window.print()}>
          <Printer className="h-4 w-4 mr-1.5" /> Print
        </Button></div>
      </div>
      {moveOpen && <MoveStudentDialog student={{ id: studentId, name: studentName }} sourceId={classId} onClose={() => setMoveOpen(false)} onMoved={async (_target, mapping) => {
        if (subjectId && mapping[subjectId]) await navigate({ to: "/summary/$studentId", params: { studentId }, search: { subject: mapping[subjectId] }, replace: true });
        setRevision((value) => value + 1);
      }} />}

      <div className="print-area max-w-3xl mx-auto bg-white shadow-sm my-6 p-10 print:p-0 print:my-0 print:max-w-none print:shadow-none">
        {/* Header */}
        <div className="flex items-start justify-between border-b pb-5">
          <div className="flex items-center gap-3">
            <Logo size={40} />
            <div>
              <div className="text-xl font-bold">MarkBook</div>
              <div className="text-xs text-muted-foreground">Every mark, perfectly recorded.</div>
            </div>
          </div>
          <div className="text-right text-sm">
            <div className="font-semibold">
              {term ? `${term.term_name}, ${term.academic_year}` : "Term: Not Set"}
            </div>
            <div className="text-muted-foreground">Student summary</div>
          </div>
        </div>

        {/* Student info */}
        <div className="mt-6">
          <h1 className="text-2xl font-bold">{studentName}</h1>
          <div className="mt-1 text-sm text-muted-foreground">
            Class: <span className="text-foreground font-medium">{className}</span>
            {subjectName && (
              <>
                {" · "}Subject: <span className="text-foreground font-medium">{subjectName}</span>
              </>
            )}
          </div>
        </div>

        {/* Missing categories warning */}
        {isMissing && (
          <div className="mt-6 rounded-md border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-300">
            {missingCategoryMessage((result as any).missing)}
          </div>
        )}

        {/* Marks table */}
        <div className="mt-8">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Marks breakdown</h2>
          <table className="mt-3 w-full border-collapse text-sm">
            <thead>
              <tr className="border-b text-left">
                <th className="py-2 font-semibold">Category</th>
                <th className="py-2 font-semibold">Entries</th>
                <th className="py-2 text-right font-semibold">Best</th>
                <th className="py-2 text-right font-semibold">Weighted</th>
              </tr>
            </thead>
            <tbody>
              {cats.map((c) => {
                const cEntries = entries.filter((e) => e.category === c.key);
                const bestId = bestIds[c.key];
                const bestEntryRow = cEntries.find((e) => e.id === bestId) ?? null;
                const bestPct = bestEntryRow
                  ? (Number(bestEntryRow.score) / Number(bestEntryRow.total_possible)) * 100
                  : null;
                return (
                  <tr key={c.key} className="border-b align-top">
                    <td className="py-3 font-medium">
                      {c.label}
                      <div className="text-xs text-muted-foreground font-normal">weight {c.weight}</div>
                    </td>
                    <td className="py-3 text-xs text-muted-foreground">
                      {cEntries.length === 0 ? (
                        <em>No entries</em>
                      ) : (
                        <ul className="space-y-0.5">
                          {cEntries.map((e) => {
                            const pct = (Number(e.score) / Number(e.total_possible)) * 100;
                            const isBest = e.id === bestId;
                            return (
                              <li key={e.id} className={isBest ? "font-semibold text-foreground" : "opacity-70"}>
                                {isBest && <Star className="inline h-3 w-3 mr-1 text-emerald-600 fill-emerald-500" aria-label="Best" />}
                                {e.score} / {e.total_possible}
                                <span className="ml-2 text-[11px]">({pct.toFixed(1)}%)</span>
                                {isBest && <span className="ml-2 text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Best Score Used</span>}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </td>
                    <td className="py-3 text-right tabular-nums">
                      {bestPct != null ? bestPct.toFixed(1) + "%" : "—"}
                    </td>
                    <td className="py-3 text-right tabular-nums font-medium">
                      {c.converted != null ? c.converted.toFixed(2) : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="mt-2 text-xs text-muted-foreground italic">
            Grade calculated using best score across all entries.
          </div>

          <div className="mt-6 grid sm:grid-cols-2 gap-3">
            <div className="border rounded-lg p-4">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">CA Total / 100</div>
              <div className="text-2xl font-bold mt-1 tabular-nums">{result.status === "ok" ? result.ca_total.toFixed(2) : "—"}</div>
              <div className="text-xs text-muted-foreground mt-0.5">
                CA converted ({settings.ca_percentage}%): <strong>{result.status === "ok" ? result.ca_converted.toFixed(2) : "—"}</strong>
              </div>
            </div>
            <div className="border rounded-lg p-4">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">Exam / 100</div>
              <div className="text-2xl font-bold mt-1 tabular-nums">
                {examScore != null ? examScore.toFixed(1) : "—"}
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">
                Exam converted ({settings.exam_percentage}%): <strong>{result.status === "ok" && result.exam_converted != null ? result.exam_converted.toFixed(2) : "—"}</strong>
              </div>
            </div>
          </div>

          {midterm && (
            <div className="mt-3 border rounded-lg p-4">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">Midterm Exam / 100</div>
              <div className="mt-2 grid grid-cols-3 gap-3 text-sm">
                <div>
                  <div className="text-xs text-muted-foreground">Section A</div>
                  <div className="text-lg font-semibold tabular-nums">{midterm.a.toFixed(1)} <span className="text-xs text-muted-foreground">/ 40</span></div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Section B</div>
                  <div className="text-lg font-semibold tabular-nums">{midterm.b.toFixed(1)} <span className="text-xs text-muted-foreground">/ 60</span></div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Total</div>
                  <div className="text-lg font-bold tabular-nums">{(midterm.a + midterm.b).toFixed(1)} <span className="text-xs text-muted-foreground">/ 100</span></div>
                </div>
              </div>
            </div>
          )}

          <div
            className={
              "mt-5 rounded-lg p-5 flex items-center justify-between " +
              gradeColorClass(result.status === "ok" ? result.final_grade : null)
            }
          >
            <div>
              <div className="text-xs uppercase tracking-wider opacity-80">Final Grade</div>
              <div className="text-xs opacity-80 mt-0.5">out of 100</div>
            </div>
            <div className="text-4xl font-bold tabular-nums">
              {result.status === "ok" && result.final_grade != null ? result.final_grade.toFixed(1) : "—"}
            </div>
          </div>
          {result.status === "ok" && !result.hasExam && (
            <div className="mt-2 text-xs text-amber-700 dark:text-amber-400">
              Exam score not yet recorded.
            </div>
          )}

          {(() => {
            const fg = result.status === "ok" ? result.final_grade : null;
            const bg = beceGrade(fg);
            return (
              <div
                className={
                  "mt-3 rounded-lg p-4 flex items-center justify-between " +
                  beceColorClass(fg)
                }
              >
                <div className="text-xs uppercase tracking-wider opacity-80">BECE Grade</div>
                <div className="text-lg font-bold">
                  {bg ? `Grade ${bg.grade}, ${bg.descriptor}` : "—"}
                </div>
              </div>
            );
          })()}
        </div>

        {/* Remarks */}
        <div className="mt-8">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Teacher remarks</h3>
          <textarea
            className="no-print mt-2 w-full border rounded-md p-3 text-sm min-h-[80px]"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Add a short comment for the student or parent…"
          />
          <div className="hidden print:block mt-2 border-t pt-3 text-sm whitespace-pre-wrap min-h-[60px]">
            {remarks}
          </div>
        </div>

        {/* Footer */}
        <div className="mt-10 pt-5 border-t text-xs text-muted-foreground flex items-center justify-between">
          <span>Generated by MarkBook · {new Date().toLocaleDateString()}</span>
          <span>{profile.full_name}</span>
        </div>
      </div>

      <Sonner />
    </div>
  );
}
