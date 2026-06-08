import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ChevronDown, ChevronUp, Download, BookOpen, ClipboardList, Pencil, Award } from "lucide-react";
import type { StudentActivity } from "@/lib/activity";

type StudentRow = { id: string; name: string; activity: StudentActivity };

type Props = {
  className: string;
  students: StudentRow[];
  subjectLabel?: string | null;
};

const CATS = [
  { key: "homework" as const, label: "Homework", Icon: Pencil, color: "text-sky-500" },
  { key: "classwork" as const, label: "Classwork", Icon: BookOpen, color: "text-indigo-500" },
  { key: "class_test" as const, label: "Class Tests", Icon: ClipboardList, color: "text-violet-500" },
];

export function ActivitySummaryPanel({ className, students, subjectLabel }: Props) {
  const [open, setOpen] = useState(false);

  const stats = useMemo(() => {
    const totals = { homework: 0, classwork: 0, class_test: 0 };
    const withAtLeastOne = { homework: 0, classwork: 0, class_test: 0 };
    let examDone = 0;
    students.forEach((s) => {
      (["homework", "classwork", "class_test"] as const).forEach((k) => {
        totals[k] += s.activity[k];
        if (s.activity[k] > 0) withAtLeastOne[k]++;
      });
      if (s.activity.examDone) examDone++;
    });
    const n = students.length || 1;
    return {
      totals,
      withAtLeastOne,
      examDone,
      examMissing: students.length - examDone,
      avg: {
        homework: totals.homework / n,
        classwork: totals.classwork / n,
        class_test: totals.class_test / n,
      },
      examPct: students.length ? Math.round((examDone / students.length) * 100) : 0,
    };
  }, [students]);

  const empty =
    stats.totals.homework === 0 &&
    stats.totals.classwork === 0 &&
    stats.totals.class_test === 0 &&
    stats.examDone === 0;

  const maxTotal = Math.max(
    stats.totals.homework,
    stats.totals.classwork,
    stats.totals.class_test,
    stats.examDone,
    1,
  );

  const downloadCsv = () => {
    const maxes = {
      homework: students.reduce((m, s) => Math.max(m, s.activity.homework), 0),
      classwork: students.reduce((m, s) => Math.max(m, s.activity.classwork), 0),
      class_test: students.reduce((m, s) => Math.max(m, s.activity.class_test), 0),
    };
    const rows = [
      [
        "Student Name",
        "Homework Count",
        "Classwork Count",
        "Tests Count",
        "Exam Done",
        "Behind Categories",
        "Overall Status",
      ],
    ];
    students.forEach((s) => {
      const a = s.activity;
      const behind: string[] = [];
      if (a.homework < maxes.homework) behind.push("Homework");
      if (a.classwork < maxes.classwork) behind.push("Classwork");
      if (a.class_test < maxes.class_test) behind.push("Tests");
      if (!a.examDone) behind.push("Exam");
      const allZero =
        a.homework === 0 && a.classwork === 0 && a.class_test === 0 && !a.examDone;
      const status = allZero ? "Not Started" : behind.length === 0 ? "Up to Date" : "Behind";
      rows.push([
        s.name,
        String(a.homework),
        String(a.classwork),
        String(a.class_test),
        a.examDone ? "Yes" : "No",
        behind.join("; "),
        status,
      ]);
    });
    const csv = rows
      .map((r) =>
        r
          .map((c) => {
            const v = String(c ?? "");
            return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
          })
          .join(","),
      )
      .join("\n");
    const date = new Date().toISOString().slice(0, 10);
    const safe = className.replace(/[^\w\-]+/g, "_");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `MarkBook-Activity-${safe}-${date}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mt-4">
      <Button variant="outline" size="sm" onClick={() => setOpen((o) => !o)}>
        {open ? <ChevronUp className="h-4 w-4 mr-1.5" /> : <ChevronDown className="h-4 w-4 mr-1.5" />}
        {open ? "Hide Activity Summary" : "View Activity Summary"}
        {subjectLabel ? <span className="ml-1 text-muted-foreground">· {subjectLabel}</span> : null}
      </Button>

      {open && (
        <Card className="mt-3 p-5">
          <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
            <h3 className="font-semibold text-lg">Activity Summary</h3>
            <Button size="sm" variant="outline" onClick={downloadCsv} disabled={students.length === 0}>
              <Download className="h-4 w-4 mr-1.5" /> Download CSV
            </Button>
          </div>

          {empty ? (
            <div className="rounded-md border border-dashed py-8 text-center text-muted-foreground text-sm">
              No activity recorded yet. Start adding scores to see your class summary here.
            </div>
          ) : (
            <>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {CATS.map(({ key, label, Icon, color }) => (
                  <div key={key} className="rounded-lg border p-4 bg-card/50">
                    <div className="flex items-center gap-2 mb-2">
                      <Icon className={`h-4 w-4 ${color}`} />
                      <div className="text-sm font-medium">{label}</div>
                    </div>
                    <div className="text-2xl font-bold tabular-nums">{stats.totals[key]}</div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      Avg {stats.avg[key].toFixed(1)} / student
                    </div>
                    <div className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">
                      {stats.withAtLeastOne[key]} with entries
                    </div>
                    <div
                      className={
                        "text-xs " +
                        (students.length - stats.withAtLeastOne[key] > 0
                          ? "text-destructive font-medium"
                          : "text-muted-foreground")
                      }
                    >
                      {students.length - stats.withAtLeastOne[key]} with none
                    </div>
                  </div>
                ))}
                <div className="rounded-lg border p-4 bg-card/50">
                  <div className="flex items-center gap-2 mb-2">
                    <Award className="h-4 w-4 text-amber-500" />
                    <div className="text-sm font-medium">Exam</div>
                  </div>
                  <div className="text-2xl font-bold tabular-nums">
                    {stats.examDone}
                    <span className="text-sm font-normal text-muted-foreground"> / {students.length}</span>
                  </div>
                  <div className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
                    {stats.examDone} completed
                  </div>
                  <div
                    className={
                      "text-xs " +
                      (stats.examMissing > 0 ? "text-destructive font-medium" : "text-muted-foreground")
                    }
                  >
                    {stats.examMissing} missing
                  </div>
                  <Progress value={stats.examPct} className="mt-2 h-2" />
                  <div className="mt-1 text-xs text-muted-foreground">{stats.examPct}% complete</div>
                </div>
              </div>

              <div className="mt-5">
                <div className="text-xs font-medium text-muted-foreground mb-2">
                  Coverage across categories
                </div>
                <div className="space-y-2">
                  {[
                    { label: "Homework", value: stats.totals.homework, color: "bg-sky-500" },
                    { label: "Classwork", value: stats.totals.classwork, color: "bg-indigo-500" },
                    { label: "Tests", value: stats.totals.class_test, color: "bg-violet-500" },
                    { label: "Exam", value: stats.examDone, color: "bg-amber-500" },
                  ].map((b) => (
                    <div key={b.label} className="flex items-center gap-3">
                      <div className="w-20 text-xs text-muted-foreground">{b.label}</div>
                      <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full ${b.color}`}
                          style={{ width: `${(b.value / maxTotal) * 100}%` }}
                        />
                      </div>
                      <div className="w-10 text-right text-xs tabular-nums">{b.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </Card>
      )}
    </div>
  );
}
