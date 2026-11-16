import { createFileRoute, useNavigate, Navigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { Sonner } from "@/components/Sonner";
import { Printer, ArrowLeft } from "lucide-react";
import {
  calculateResult,
  type Settings as GradingSettings,
  DEFAULT_SETTINGS,
  beceGrade,
  beceColorClass,
  computePositions,
} from "@/lib/grading";

type SearchParams = { subject?: string };

export const Route = createFileRoute("/class-summary/$classId")({
  head: () => ({ meta: [{ title: 'Class Summary | MarkBook' }, { name: "description", content: 'View and print class grades, averages and positions.' }, { property: "og:title", content: 'Class Summary | MarkBook' }, { property: "og:description", content: 'View and print class grades, averages and positions.' }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  validateSearch: (search: Record<string, unknown>): SearchParams => ({
    subject: typeof search.subject === "string" ? search.subject : undefined,
  }),
  component: ClassSummaryPage,
});

type Student = { id: string; name: string };
type ScoreEntry = {
  student_id: string;
  category: "classwork" | "class_test" | "homework";
  score: number;
  total_possible: number;
};
type ExamRow = { student_id: string; score: number };

type StudentRow = {
  id: string;
  name: string;
  hasResults: boolean;
  classwork: number;
  classtest: number;
  homework: number;
  ca_total: number;
  ca_converted: number;
  exam_raw: number | null;
  exam_converted: number;
  final_grade: number;
};

function ClassSummaryPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const { classId } = Route.useParams();
  const { subject: subjectId } = Route.useSearch();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [className, setClassName] = useState("");
  const [subjectName, setSubjectName] = useState<string | null>(null);
  const [settings, setSettings] = useState<GradingSettings>(DEFAULT_SETTINGS);
  const [rows, setRows] = useState<StudentRow[]>([]);
  const [remarks, setRemarks] = useState("");
  const [term, setTerm] = useState<{ term_name: string; academic_year: string } | null>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);

      const [{ data: c }, { data: studs }, { data: sett }, subRes] = await Promise.all([
        supabase.from("classes").select("name, term_id").eq("id", classId).maybeSingle(),
        supabase.from("students").select("id,name").eq("class_id", classId).order("name"),
        supabase.from("settings").select("*").eq("user_id", user.id).maybeSingle(),
        subjectId
          ? supabase.from("class_subjects").select("subject_name").eq("id", subjectId).maybeSingle()
          : Promise.resolve({ data: null } as { data: { subject_name: string } | null }),
      ]);

      setClassName(c?.name ?? "");
      setSubjectName((subRes?.data as { subject_name: string } | null)?.subject_name ?? null);

      if (c?.term_id) {
        const { data: t } = await supabase
          .from("academic_terms")
          .select("term_name, academic_year")
          .eq("id", c.term_id)
          .maybeSingle();
        setTerm(t ?? null);
      } else {
        setTerm(null);
      }

      const liveSettings: GradingSettings = sett
        ? {
            classwork_weight: Number(sett.classwork_weight),
            classtest_weight: Number(sett.classtest_weight),
            homework_weight: Number(sett.homework_weight),
            ca_percentage: Number(sett.ca_percentage),
            exam_percentage: Number(sett.exam_percentage),
          }
        : DEFAULT_SETTINGS;
      setSettings(liveSettings);

      const students = (studs ?? []) as Student[];
      if (students.length === 0) {
        setRows([]);
        setLoading(false);
        return;
      }
      const ids = students.map((s) => s.id);

      let scoresQ = supabase
        .from("score_entries")
        .select("student_id,category,score,total_possible,subject_id")
        .in("student_id", ids);
      let examQ = supabase
        .from("exam_scores")
        .select("student_id,score,subject_id")
        .in("student_id", ids);
      let calcQ = supabase
        .from("calculated_results")
        .select("student_id,subject_id")
        .in("student_id", ids)
        .eq("is_outdated", false);

      if (subjectId) {
        scoresQ = scoresQ.eq("subject_id", subjectId);
        examQ = examQ.eq("subject_id", subjectId);
        calcQ = calcQ.eq("subject_id", subjectId);
      } else {
        scoresQ = scoresQ.is("subject_id", null);
        examQ = examQ.is("subject_id", null);
        calcQ = calcQ.is("subject_id", null);
      }

      const [{ data: scores }, { data: exams }, { data: calcs }] = await Promise.all([
        scoresQ,
        examQ,
        calcQ,
      ]);

      const calcSet = new Set((calcs ?? []).map((r) => r.student_id));
      const scoresByStudent = new Map<string, ScoreEntry[]>();
      ((scores ?? []) as ScoreEntry[]).forEach((s) => {
        const arr = scoresByStudent.get(s.student_id) ?? [];
        arr.push(s);
        scoresByStudent.set(s.student_id, arr);
      });
      const examByStudent = new Map<string, number>();
      ((exams ?? []) as ExamRow[]).forEach((e) => {
        examByStudent.set(e.student_id, Number(e.score));
      });

      const built: StudentRow[] = students.map((s) => {
        const hasResults = calcSet.has(s.id);
        const entries = scoresByStudent.get(s.id) ?? [];
        const exam = examByStudent.has(s.id) ? examByStudent.get(s.id)! : null;
        const r = calculateResult(
          entries.map((e) => ({
            category: e.category,
            score: Number(e.score),
            total_possible: Number(e.total_possible),
          })),
          exam,
          liveSettings,
        );
        if (r.status !== "ok") {
          return {
            id: s.id,
            name: s.name,
            hasResults: false,
            classwork: 0,
            classtest: 0,
            homework: 0,
            ca_total: 0,
            ca_converted: 0,
            exam_raw: exam,
            exam_converted: 0,
            final_grade: 0,
          };
        }
        return {
          id: s.id,
          name: s.name,
          hasResults: hasResults && r.final_grade != null,
          classwork: r.classwork_converted,
          classtest: r.classtest_converted,
          homework: r.homework_converted,
          ca_total: r.ca_total,
          ca_converted: r.ca_converted,
          exam_raw: exam,
          exam_converted: r.exam_converted ?? 0,
          final_grade: r.final_grade ?? 0,
        };
      });

      setRows(built);
      setLoading(false);
    })();
  }, [user, classId, subjectId]);

  if (authLoading) return null;
  if (!user) return <Navigate to="/login" />;
  if (!profile) return <Navigate to="/role-selection" />;
  if (loading) return <div className="p-10 text-muted-foreground">Loading…</div>;

  const withResults = rows.filter((r) => r.hasResults);
  const avg = (pick: (r: StudentRow) => number) =>
    withResults.length === 0
      ? null
      : withResults.reduce((s, r) => s + pick(r), 0) / withResults.length;

  const avgClasswork = avg((r) => r.classwork);
  const avgClasstest = avg((r) => r.classtest);
  const avgHomework = avg((r) => r.homework);
  const avgCaTotal = avg((r) => r.ca_total);
  const avgCaConverted = avg((r) => r.ca_converted);
  const avgExamRaw =
    withResults.filter((r) => r.exam_raw != null).length === 0
      ? null
      : withResults
          .filter((r) => r.exam_raw != null)
          .reduce((s, r) => s + (r.exam_raw ?? 0), 0) /
        withResults.filter((r) => r.exam_raw != null).length;
  const avgExamConverted = avg((r) => r.exam_converted);
  const avgFinal = avg((r) => r.final_grade);

  const fmt = (n: number | null | undefined, digits = 1) =>
    n == null || Number.isNaN(n) ? "—" : n.toFixed(digits);

  const finalClass = (g: number) =>
    g >= 70 ? "print-final-high" : g >= 50 ? "print-final-mid" : "print-final-low";

  const positions = computePositions(
    rows.map((r) => ({ id: r.id, final_grade: r.hasResults ? r.final_grade : null })),
  );

  const termHeader = term
    ? `Academic Year: ${term.academic_year}, ${term.term_name}`
    : "Term: Not Set";

  const today = new Date().toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="min-h-screen bg-muted/30 print:bg-white">
      {/* Toolbar */}
      <div className="no-print sticky top-0 z-10 bg-card border-b px-6 py-3 flex items-center justify-between">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate({ to: "/class/$classId", params: { classId } })}
        >
          <ArrowLeft className="h-4 w-4 mr-1.5" /> Back to class
        </Button>
        <Button onClick={() => window.print()}>
          <Printer className="h-4 w-4 mr-1.5" /> Print
        </Button>
      </div>

      <div className="print-area max-w-[1100px] mx-auto bg-white shadow-sm my-6 p-8 print:p-0 print:my-0 print:max-w-none print:shadow-none">
        {/* Header */}
        <div className="flex items-start justify-between border-b pb-4">
          <div className="flex items-center gap-3">
            <Logo size={36} />
            <div>
              <div className="text-lg font-bold">MarkBook</div>
              <div className="text-[11px] text-muted-foreground">
                Every mark, perfectly recorded.
              </div>
            </div>
          </div>
          <div className="text-right text-xs">
            <div className="font-semibold text-sm">{termHeader}</div>
            <div className="text-muted-foreground">Class summary</div>
          </div>
        </div>

        <div className="mt-5 flex items-end justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold">{className}</h1>
            <div className="mt-1 text-sm text-muted-foreground">
              {subjectName && (
                <>
                  Subject: <span className="text-foreground font-medium">{subjectName}</span>
                  {" · "}
                </>
              )}
              Teacher: <span className="text-foreground font-medium">{profile.full_name}</span>
              {" · "}
              {rows.length} student{rows.length === 1 ? "" : "s"}
            </div>
          </div>
          <div className="text-xs text-muted-foreground">Generated {today}</div>
        </div>

        {/* Table */}
        <div className="mt-6 print-table-wrap">
          <table className="class-summary-table w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="text-left">Student</th>
                <th>
                  Classwork
                  <div className="th-sub">/ {settings.classwork_weight}</div>
                </th>
                <th>
                  Class Tests
                  <div className="th-sub">/ {settings.classtest_weight}</div>
                </th>
                <th>
                  Homework
                  <div className="th-sub">/ {settings.homework_weight}</div>
                </th>
                <th>
                  CA Total
                  <div className="th-sub">/ 100</div>
                </th>
                <th>
                  CA Conv.
                  <div className="th-sub">/ {settings.ca_percentage}</div>
                </th>
                <th>
                  Exam
                  <div className="th-sub">/ 100</div>
                </th>
                <th>
                  Exam Conv.
                  <div className="th-sub">/ {settings.exam_percentage}</div>
                </th>
                <th>
                  Final
                  <div className="th-sub">/ 100</div>
                </th>
                <th>
                  Grade
                  <div className="th-sub">BECE</div>
                </th>
                <th>
                  Position
                  <div className="th-sub">Class rank</div>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={11} className="text-center text-muted-foreground py-6">
                    No students in this class.
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const bg = r.hasResults ? beceGrade(r.final_grade) : null;
                  const pos = positions.get(r.id);
                  return (
                    <tr key={r.id}>
                      <td className="text-left font-medium">{r.name}</td>
                      {r.hasResults ? (
                        <>
                          <td>{fmt(r.classwork, 2)}</td>
                          <td>{fmt(r.classtest, 2)}</td>
                          <td>{fmt(r.homework, 2)}</td>
                          <td>{fmt(r.ca_total, 2)}</td>
                          <td>{fmt(r.ca_converted, 2)}</td>
                          <td>{fmt(r.exam_raw, 1)}</td>
                          <td>{fmt(r.exam_converted, 2)}</td>
                          <td className={"final-cell " + finalClass(r.final_grade)}>
                            {fmt(r.final_grade, 1)}
                          </td>
                          <td className={"font-semibold " + beceColorClass(r.final_grade)}>
                            {bg ? `Grade ${bg.grade}, ${bg.descriptor}` : "—"}
                          </td>
                          <td className="font-semibold">{pos ?? "—"}</td>
                        </>
                      ) : (
                        <>
                          <td>—</td>
                          <td>—</td>
                          <td>—</td>
                          <td>—</td>
                          <td>—</td>
                          <td>—</td>
                          <td>—</td>
                          <td>—</td>
                          <td>—</td>
                          <td>—</td>
                        </>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
            {withResults.length > 0 && (
              <tfoot>
                <tr className="class-avg-row">
                  <td className="text-left">Class Average</td>
                  <td>{fmt(avgClasswork, 2)}</td>
                  <td>{fmt(avgClasstest, 2)}</td>
                  <td>{fmt(avgHomework, 2)}</td>
                  <td>{fmt(avgCaTotal, 2)}</td>
                  <td>{fmt(avgCaConverted, 2)}</td>
                  <td>{fmt(avgExamRaw, 1)}</td>
                  <td>{fmt(avgExamConverted, 2)}</td>
                  <td
                    className={
                      "final-cell " +
                      (avgFinal != null ? finalClass(avgFinal) : "")
                    }
                  >
                    {fmt(avgFinal, 1)}
                  </td>
                  <td className={"font-semibold " + (avgFinal != null ? beceColorClass(avgFinal) : "")}>
                    {avgFinal != null && beceGrade(avgFinal)
                      ? `Grade ${beceGrade(avgFinal)!.grade}, ${beceGrade(avgFinal)!.descriptor}`
                      : "—"}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
          <div className="mt-2 text-[11px] text-muted-foreground">
            Students without calculated results show a dash and are excluded from the class
            average.
          </div>
        </div>

        {/* Remarks */}
        <div className="mt-8">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Notes
          </h3>
          <textarea
            className="no-print mt-2 w-full border rounded-md p-3 text-sm min-h-[70px]"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Optional notes for this class summary…"
          />
          <div className="hidden print:block mt-2 border-t pt-3 text-sm whitespace-pre-wrap min-h-[50px]">
            {remarks}
          </div>
        </div>

        <div className="mt-8 pt-4 border-t text-[11px] text-muted-foreground flex items-center justify-between">
          <span>Generated by MarkBook · {today}</span>
          <span>{profile.full_name}</span>
        </div>
      </div>

      <Sonner />
    </div>
  );
}
