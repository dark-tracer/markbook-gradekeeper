import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, CalendarDays, Download, Lightbulb, ThumbsDown } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ClassAverageChart } from "@/components/ClassAverageChart";
import { analyticsResult, classComparison, sortClasses } from "@/lib/analytics";
import { plannerData, type PlannerData } from "@/lib/lesson-planner/data";
import { behindCsv, behindCsvName } from "@/lib/activityOverview";
import { classTip, type BehindCategory, type BehindStudent, type CombinedBehind, type DashboardClass } from "@/lib/dashboard";
import { deliverFile } from "@/lib/download";

const selectClass = "h-9 rounded-md border border-input bg-card px-2 text-sm text-foreground";
const shortDate = (date: string, year = false) => new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}) });

export function PerformancePanel({ terms, term, onTerm, bySubject, subject, onSubject, data, loading }: {
  terms: { id: string; term_name: string; academic_year: string }[];
  term: string;
  onTerm: (value: string) => void;
  bySubject: boolean;
  subject: string;
  onSubject: (value: string) => void;
  data: z.infer<typeof analyticsResult> | null;
  loading: boolean;
}) {
  const rows = sortClasses(data?.classes ?? [], "alphabetical");
  const comparison = classComparison(rows);
  const termName = terms.find((item) => item.id === term)?.term_name ?? "Selected term";
  const subjectName = data?.subject ?? (subject || "All subjects");
  return <Card className="min-w-0 rounded-2xl p-5 shadow-card sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-xl font-semibold">Class Performance</h2><p className="mt-1 text-sm text-muted-foreground">Average final grade, {subjectName}, {termName}</p></div>
      <div className="flex flex-wrap gap-2">
        <select aria-label="Performance term" className={selectClass} value={term} onChange={(event) => onTerm(event.target.value)}>{terms.length === 0 && <option value="">No terms</option>}{terms.map((item) => <option key={item.id} value={item.id}>{item.term_name}</option>)}</select>
        {bySubject && <select aria-label="Performance subject" className={selectClass} value={subject} onChange={(event) => onSubject(event.target.value)}><option value="">All subjects</option>{data?.subjects.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}</select>}
      </div>
    </div>
    {loading ? <div className="mt-6 h-72 animate-pulse rounded-lg bg-muted" /> : rows.length === 0 ? <p className="py-16 text-center text-sm text-muted-foreground">Create a class in this term to see performance here.</p> : comparison.mean === null ? <p className="py-16 text-center text-sm text-muted-foreground">Calculate grades for your classes to see how they compare.</p> : <>
      <div className="mt-4"><ClassAverageChart rows={rows} mean={comparison.mean} passingScore={data?.passingScore ?? null} compact /></div>
      <dl className="mt-4 grid gap-3 border-t pt-4 text-sm sm:grid-cols-3">
        <div><dt className="text-xs text-muted-foreground">Highest</dt><dd className="mt-1 font-medium">{comparison.highest?.name} <span className="tabular-nums">{comparison.highest?.average.toFixed(1)}</span></dd></div>
        <div><dt className="text-xs text-muted-foreground">Lowest</dt><dd className="mt-1 font-medium">{comparison.lowest?.name} <span className="tabular-nums">{comparison.lowest?.average.toFixed(1)}</span></dd></div>
        <div><dt className="text-xs text-muted-foreground">Gap</dt><dd className="mt-1 font-medium tabular-nums">{comparison.gap?.toFixed(1)} points</dd></div>
      </dl>
    </>}
    <div className="mt-5 border-t pt-4 text-right"><Link to="/analytics" search={{ term, ...(subject ? { subject } : {}) }} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">View full analytics <ArrowRight className="size-4" /></Link></div>
  </Card>;
}

export function PlannerPanel({ userId }: { userId: string }) {
  const [data, setData] = useState<PlannerData | null>(null);
  useEffect(() => { let live = true; void plannerData(userId).then((value) => { if (live) setData(value); }).catch(() => { if (live) setData(null); }); return () => { live = false; }; }, [userId]);
  const today = new Date().toISOString().slice(0, 10);
  const week = data?.weeks.find((item) => item.start_date <= today && item.end_date >= today && item.week_type !== "Break");
  const currentPlan = week ? data?.plans.find((item) => item.week_number === week.week_number && item.calendar_id === week.calendar_id) : undefined;
  const lastPlan = data?.plans[0];
  return <Card className="rounded-2xl p-5 shadow-none">
    <div className="flex items-center gap-2"><BookOpen className="size-5 text-primary" /><h2 className="text-lg font-semibold">Lesson Planner</h2></div>
    <div className="mt-5 flex items-start gap-3"><CalendarDays className="mt-0.5 size-5 shrink-0 text-muted-foreground" /><div><p className="text-sm font-medium">{week ? `Week ${week.week_number}, ${shortDate(week.start_date)} to ${shortDate(week.end_date, true)}` : "This week’s lesson plan"}</p><span className="mt-2 inline-flex rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">{currentPlan ? "Plan generated" : "Plan not generated"}</span></div></div>
    <Button asChild variant="outline" className="mt-5 w-full border-primary text-primary hover:bg-primary-soft hover:text-primary"><Link to="/lesson-planner" hash="generate-heading">{currentPlan ? "Open this week’s plan" : "Generate this week’s plan"}</Link></Button>
    <div className="mt-3 text-center"><Link to="/lesson-planner" hash="saved-plans" className="text-sm text-muted-foreground hover:text-primary hover:underline">Saved plans</Link></div>
    <p className="mt-5 border-t pt-4 text-xs text-muted-foreground">{lastPlan ? `Last plan: Week ${lastPlan.week_number}, ${lastPlan.subject}` : "No saved plans yet."}</p>
  </Card>;
}

export function TipPanel({ rows, classes }: { rows: CombinedBehind[]; classes: DashboardClass[] }) {
  const [variant, setVariant] = useState(0);
  const [saved, setSaved] = useState(false);
  const tip = classTip(rows);
  const categories = ["homework", "classwork", "class_test"] as const;
  const category = tip ? categories[variant % categories.length]! : "homework";
  const affected = tip ? rows.filter((row) => row.className === tip.className && row[category] > 0).length : 0;
  const total = classes.find((row) => row.name === tip?.className)?.student_count ?? 0;
  if (!tip) return <Card className="rounded-2xl bg-primary-soft/60 p-5 shadow-none"><div className="flex items-center gap-2"><Lightbulb className="size-5 text-primary" /><h2 className="text-lg font-semibold">Tip for you</h2></div><p className="mt-4 text-sm leading-6">Your class activity is up to date. Keep recording exercises as you give them so this dashboard stays useful.</p></Card>;
  const label = category === "class_test" ? "Class tests" : category === "classwork" ? "Classwork" : "Homework";
  return <Card className="rounded-2xl bg-primary-soft/60 p-5 shadow-none">
    <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2"><Lightbulb className="size-5 text-primary" /><h2 className="text-lg font-semibold">Tip for you</h2></div><span className="rounded-full bg-primary/10 px-2 py-1 text-[11px] text-primary">Based on {tip.className}</span></div>
    <p className="mt-4 text-sm leading-6">{label} is lagging in {tip.className}. Set it at the start of the lesson, review it in the first five minutes of the next lesson, and keep a list of who is missing it.</p>
    <p className="mt-3 text-xs leading-5 text-muted-foreground">Why you are seeing this: {affected} of {total} students have fewer {label.toLowerCase()} entries than their classmates.</p>
    <div className="mt-4 flex items-center gap-1"><Button variant="ghost" size="sm" onClick={() => { setVariant((value) => value + 1); setSaved(false); }}>Show another</Button><Button variant="ghost" size="sm" onClick={() => { setSaved(true); window.localStorage.setItem("markbook.saved_tip", `${tip.className}:${category}`); toast.success("Tip saved"); }}>{saved ? "Saved" : "Save"}</Button><Button variant="ghost" size="icon" className="ml-auto" aria-label="Not useful" title="Not useful" onClick={() => { setVariant((value) => value + 1); toast.success("We’ll show a different tip"); }}><ThumbsDown className="size-4" /></Button></div>
  </Card>;
}

export function BehindPanel({ rows, rawRows, category, onCategory }: { rows: CombinedBehind[]; rawRows: BehindStudent[]; category: BehindCategory; onCategory: (value: BehindCategory) => void }) {
  const [showAll, setShowAll] = useState(false);
  useEffect(() => setShowAll(false), [category]);
  const tabs: { key: BehindCategory; label: string }[] = [{ key: "all", label: "All" }, { key: "homework", label: "Homework" }, { key: "classwork", label: "Classwork" }, { key: "class_test", label: "Tests" }];
  const download = async () => {
    const filtered = category === "all" ? rawRows : rawRows.filter((row) => row[`${category}_short`] > 0);
    await deliverFile(new Blob([behindCsv(filtered)], { type: "text/csv;charset=utf-8" }), behindCsvName());
    toast.success(`Downloaded ${new Set(filtered.map((row) => row.student_id)).size} students.`);
  };
  return <Card id="students-behind" className="min-w-0 rounded-2xl p-5 shadow-none scroll-mt-24">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Students Falling Behind</h2><Button variant="ghost" size="sm" disabled={!rows.length} onClick={() => void download()}><Download className="size-4" />Download CSV</Button></div>
    <div className="mt-4 flex gap-5 border-b" role="tablist" aria-label="Missing work category">{tabs.map((tab) => <button key={tab.key} role="tab" aria-selected={category === tab.key} onClick={() => onCategory(tab.key)} className={`-mb-px border-b-2 pb-2 text-sm ${category === tab.key ? "border-primary font-medium text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>{tab.label}</button>)}</div>
    {rows.length === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">Every student is up to date in this category.</p> : <div className="mt-2 overflow-x-auto"><table className="w-full min-w-[430px] text-left text-sm"><thead className="text-xs text-muted-foreground"><tr><th className="py-2 font-medium">Student</th><th className="py-2 font-medium">Class</th><th className="py-2 font-medium">Missing</th></tr></thead><tbody>{(showAll ? rows : rows.slice(0, 5)).map((row) => <tr key={row.id} className="border-t"><td className="py-3 pr-3"><Link to="/class/$classId" params={{ classId: row.classId }} search={{ student: row.studentId }} className="font-medium hover:text-primary hover:underline">{row.studentName}</Link></td><td className="py-3 pr-3 text-muted-foreground">{row.className}</td><td className="py-3"><div className="flex flex-wrap gap-1.5">{([{ key: "homework" as const, label: "Homework", value: row.homework }, { key: "classwork" as const, label: "Classwork", value: row.classwork }, { key: "class_test" as const, label: "Tests", value: row.class_test }]).filter((item) => item.value > 0 && (category === "all" || category === item.key)).map((item) => <span key={item.key} className="rounded-full bg-warning/10 px-2 py-0.5 text-xs text-warning-foreground">{item.label} {item.value}</span>)}</div></td></tr>)}</tbody></table></div>}
    {rows.length > 5 && <div className="mt-3 border-t pt-3"><button onClick={() => setShowAll((value) => !value)} className="text-sm font-medium text-primary hover:underline">{showAll ? "Show fewer students" : `View all ${rows.length} students`}</button></div>}
  </Card>;
}
