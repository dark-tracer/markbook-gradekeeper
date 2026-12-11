import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { ChevronDown, ChevronUp, Download, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { deliverFile } from "@/lib/download";
import { behindCsv, behindCsvName, countTone, relativeDays } from "@/lib/activityOverview";

type Term = { id: string; term_name: string; academic_year: string; is_active: boolean };
type Group = {
  class_id: string | null; class_name: string | null; subject_id: string | null; subject_name: string | null;
  student_count: number; homework_given: number; classwork_given: number; class_test_given: number;
  homework_last: string | null; classwork_last: string | null; class_test_last: string | null;
  students_behind: number; has_subject_entries: boolean;
};
type Behind = {
  student_id: string; student_name: string; class_id: string; class_name: string; subject_id: string | null; subject_name: string | null;
  homework_count: number; classwork_count: number; class_test_count: number;
  homework_given: number; classwork_given: number; class_test_given: number;
  homework_short: number; classwork_short: number; class_test_short: number; total_missing: number; total_rows: number;
};
type Cat = "all" | "homework" | "classwork" | "class_test";
const CATS: { key: Exclude<Cat, "all">; label: string }[] = [
  { key: "homework", label: "Homework" }, { key: "classwork", label: "Classwork" }, { key: "class_test", label: "Class Tests" },
];
const selectCls = "h-9 rounded-md border border-input bg-card px-2 text-sm min-w-0";
const toneCls: Record<string, string> = {
  none: "text-muted-foreground",
  zero: "text-destructive bg-destructive/10",
  partial: "text-amber-700 dark:text-amber-300 bg-amber-500/15",
  full: "text-emerald-700 dark:text-emerald-300 bg-emerald-500/15",
};
const gkey = (c: string | null, s: string | null) => `${c ?? ""}|${s ?? ""}`;

export function ActivityOverview({ userId, isClassTeacher }: { userId: string; isClassTeacher: boolean }) {
  const [terms, setTerms] = useState<Term[]>([]);
  const [term, setTerm] = useState("");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [subject, setSubject] = useState("");
  const [archived, setArchived] = useState(false);
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [rows, setRows] = useState<Behind[]>([]);
  const [total, setTotal] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [open1, setOpen1] = useState(true);
  const [open2, setOpen2] = useState(true);
  const [sort1, setSort1] = useState<"behind" | "name" | "stale">("behind");
  const [showAll, setShowAll] = useState(false);
  const [cat, setCat] = useState<Cat>("all");
  const [group, setGroup] = useState("");
  const [search, setSearch] = useState("");
  const [sort2, setSort2] = useState<"missing" | "name" | "class">("missing");
  const [limit, setLimit] = useState(10);
  const section2 = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void (async () => {
      const [{ data: ts }, { data: subs }] = await Promise.all([
        supabase.from("academic_terms").select("id, term_name, academic_year, is_active").eq("user_id", userId).order("created_at", { ascending: false }),
        supabase.from("class_subjects").select("subject_name"),
      ]);
      const list = (ts as Term[]) ?? [];
      setTerms(list);
      setTerm((list.find((t) => t.is_active) ?? list[0])?.id ?? "");
      const m = new Map<string, string>();
      (subs ?? []).forEach((s) => { const k = s.subject_name.trim().replace(/\s+/g, " ").toLowerCase(); if (k && !m.has(k)) m.set(k, s.subject_name.trim().replace(/\s+/g, " ")); });
      setSubjects([...m.values()].sort((a, b) => a.localeCompare(b)));
    })();
  }, [userId]);

  const base = useMemo(() => ({ _term: term, _subject: isClassTeacher && subject ? subject : null, _include_archived: archived, _class_teacher: isClassTeacher }), [term, subject, archived, isClassTeacher]);
  const behindArgs = useCallback((lim: number) => {
    const [c, s] = group ? group.split("|") : ["", ""];
    return { ...base, _class: c || null, _group_subject: s || null, _filter_group: !!group, _category: cat, _search: search.trim(), _sort: sort2, _limit: lim, _offset: 0 };
  }, [base, group, cat, search, sort2]);

  const fetchAll = useCallback(async () => {
    if (!term) { setGroups([]); setRows([]); setTotal(0); return; }
    setRefreshing(true);
    const [g, b] = await Promise.all([
      supabase.rpc("class_activity_overview", base as never),
      supabase.rpc("students_behind", behindArgs(limit) as never),
    ]);
    setRefreshing(false);
    if (g.error || b.error) { toast.error("Could not load class activity."); return; }
    setGroups((g.data as Group[]) ?? []);
    const br = (b.data as Behind[]) ?? [];
    setRows(br); setTotal(Number(br[0]?.total_rows ?? 0));
  }, [term, base, behindArgs, limit]);

  const latest = useRef(fetchAll);
  latest.current = fetchAll;
  useEffect(() => { void fetchAll(); }, [fetchAll]);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const kick = () => { clearTimeout(t); t = setTimeout(() => void latest.current(), 400); };
    const ch = supabase.channel("activity-overview").on("postgres_changes", { event: "*", schema: "public", table: "score_entries" }, kick).subscribe();
    const onFocus = () => void latest.current();
    const onVis = () => { if (document.visibilityState === "visible") onFocus(); };
    window.addEventListener("focus", onFocus);
    window.addEventListener("markbook:activity-changed", onFocus);
    document.addEventListener("visibilitychange", onVis);
    return () => { clearTimeout(t); supabase.removeChannel(ch); window.removeEventListener("focus", onFocus); window.removeEventListener("markbook:activity-changed", onFocus); document.removeEventListener("visibilitychange", onVis); };
  }, []);
  useEffect(() => setLimit(10), [group, cat, search, sort2, base]);

  const realGroups = (groups ?? []).filter((g) => g.class_id);
  const note = (groups ?? []).some((g) => g.has_subject_entries);
  const behindCount = realGroups.reduce((n, g) => n + g.students_behind, 0);
  const behindClasses = new Set(realGroups.filter((g) => g.students_behind > 0).map((g) => g.class_id)).size;
  const anyEntries = realGroups.some((g) => g.homework_given + g.classwork_given + g.class_test_given > 0);
  const sorted = useMemo(() => {
    const last = (g: Group) => Math.max(...[g.homework_last, g.classwork_last, g.class_test_last].map((d) => (d ? new Date(d).getTime() : 0)));
    const byName = (a: Group, b: Group) => (a.class_name ?? "").localeCompare(b.class_name ?? "") || (a.subject_name ?? "").localeCompare(b.subject_name ?? "");
    return [...realGroups].sort((a, b) => sort1 === "behind" ? b.students_behind - a.students_behind || byName(a, b) : sort1 === "name" ? byName(a, b) : last(a) - last(b) || byName(a, b));
  }, [realGroups, sort1]);
  const filtersActive = !!(group || search.trim() || cat !== "all" || subject || archived);
  const clearFilters = () => { setGroup(""); setSearch(""); setCat("all"); setSubject(""); setArchived(false); };

  const pickGroup = (g: Group) => { setGroup(gkey(g.class_id, g.subject_id)); setCat("all"); setOpen2(true); setTimeout(() => section2.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); };
  const download = async () => {
    const { data, error } = await supabase.rpc("students_behind", behindArgs(100000) as never);
    if (error) return toast.error("Could not prepare the download.");
    const list = (data as Behind[]) ?? [];
    await deliverFile(new Blob([behindCsv(list)], { type: "text/csv;charset=utf-8" }), behindCsvName());
    toast.success(`Downloaded ${list.length} students.`);
  };

  const classSearch = (classId: string, subjectId: string | null, studentId?: string) =>
    ({ ...(isClassTeacher && subjectId ? { subject: subjectId } : {}), ...(studentId ? { student: studentId } : {}) });

  const given = (n: number, last: string | null) => n > 0
    ? <div><div className="font-semibold tabular-nums">{n}</div><div className="text-[11px] text-muted-foreground">Last given {relativeDays(last)}</div></div>
    : <span className="text-muted-foreground">None yet</span>;
  const chip = (g: Group) => g.students_behind > 0
    ? <button onClick={() => pickGroup(g)} className="rounded-full px-2.5 py-0.5 text-xs font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25">{g.students_behind} behind</button>
    : <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">Up to date</span>;
  const countCell = (count: number, gv: number, short: number) => {
    const tone = countTone(count, gv);
    if (tone === "none") return <span className="text-muted-foreground">–</span>;
    return <div title={`Highest count in this class is ${gv}. This student has ${count}.`} className={`inline-block rounded-md px-2 py-1 ${toneCls[tone]}`}>
      <div className="font-semibold tabular-nums">{count} of {gv}</div>
      {short > 0 && <div className="text-[11px]">{short} missing</div>}
    </div>;
  };
  const head = (title: string, open: boolean, toggle: () => void) => (
    <button onClick={toggle} className="flex w-full items-center justify-between gap-2 text-left" aria-expanded={open}>
      <h2 className="text-lg font-semibold">{title}</h2>{open ? <ChevronUp className="size-4 shrink-0" /> : <ChevronDown className="size-4 shrink-0" />}
    </button>
  );
  const shimmer = refreshing ? "animate-pulse" : "";

  return (
    <section className="mt-8 space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0"><h2 className="text-xl font-bold">Class activity</h2>
          {groups && <p className="text-sm text-muted-foreground">{behindCount > 0 ? `${behindCount} students are behind in at least one category across ${behindClasses} classes.` : "Every student is up to date."}</p>}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <select aria-label="Term" className={selectCls} value={term} onChange={(e) => setTerm(e.target.value)}>
            {terms.length === 0 && <option value="">No terms</option>}
            {terms.map((t) => <option key={t.id} value={t.id}>{t.term_name}, {t.academic_year}</option>)}
          </select>
          {isClassTeacher && <select aria-label="Subject" className={selectCls} value={subject} onChange={(e) => setSubject(e.target.value)}>
            <option value="">All Subjects</option>{subjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>}
          <label className="flex items-center gap-2 text-sm"><Switch checked={archived} onCheckedChange={setArchived} aria-label="Include archived classes" />Include archived</label>
        </div>
      </div>
      {note && <p className="text-xs text-muted-foreground">Some entries were recorded under subjects in Class Teacher mode. Switch to Class Teacher mode to see them.</p>}

      <Card className={`p-4 sm:p-5 ${shimmer}`}>
        {head("Class Activity Overview", open1, () => setOpen1(!open1))}
        {open1 && (groups === null ? <div className="mt-4 h-24 rounded bg-muted animate-pulse" /> : realGroups.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">{filtersActive ? "No results for these filters." : "No classes in this term yet. Create a class to see activity here."}
            {filtersActive && <Button variant="link" size="sm" onClick={clearFilters}>Clear Filters</Button>}</p>
        ) : <>
          {!anyEntries && <p className="mt-3 text-sm text-muted-foreground">No classwork, homework, or class tests recorded yet. Add scores to see activity here.</p>}
          <div className="mt-3 flex justify-end"><select aria-label="Sort classes" className={selectCls} value={sort1} onChange={(e) => setSort1(e.target.value as typeof sort1)}>
            <option value="behind">Most Behind</option><option value="name">Class Name A to Z</option><option value="stale">Least Recently Given</option></select></div>
          <table className="mt-3 hidden w-full text-sm md:table">
            <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-2">Class</th><th>Students</th><th>Homework Given</th><th>Classwork Given</th><th>Class Tests Given</th><th>Students Behind</th><th /></tr></thead>
            <tbody>{(showAll ? sorted : sorted.slice(0, 8)).map((g) => (
              <tr key={gkey(g.class_id, g.subject_id)} className="border-t align-top">
                <td className="py-3 pr-2"><div className="font-medium">{g.class_name}</div>{isClassTeacher && <div className="text-xs text-muted-foreground">{g.subject_name}</div>}</td>
                <td className="py-3 tabular-nums">{g.student_count}</td>
                <td className="py-3">{given(g.homework_given, g.homework_last)}</td>
                <td className="py-3">{given(g.classwork_given, g.classwork_last)}</td>
                <td className="py-3">{given(g.class_test_given, g.class_test_last)}</td>
                <td className="py-3">{chip(g)}</td>
                <td className="py-3 text-right"><Link to="/class/$classId" params={{ classId: g.class_id! }} search={classSearch(g.class_id!, g.subject_id)} className="inline-flex items-center gap-1 text-primary hover:underline whitespace-nowrap">View Class <ArrowRight className="size-3.5" /></Link></td>
              </tr>))}</tbody>
          </table>
          <div className="mt-3 grid gap-3 md:hidden">{(showAll ? sorted : sorted.slice(0, 8)).map((g) => (
            <div key={gkey(g.class_id, g.subject_id)} className="rounded-lg border p-3">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><div className="min-w-0"><div className="font-medium truncate">{g.class_name}</div>{isClassTeacher && <div className="text-xs text-muted-foreground truncate">{g.subject_name}</div>}</div>
                <Link to="/class/$classId" params={{ classId: g.class_id! }} search={classSearch(g.class_id!, g.subject_id)} className="text-sm text-primary">View Class</Link></div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-sm">{([["Homework", g.homework_given, g.homework_last], ["Classwork", g.classwork_given, g.classwork_last], ["Class Tests", g.class_test_given, g.class_test_last]] as const).map(([l, n, d]) => (
                <div key={l} className="rounded-md bg-muted/50 p-2 min-w-0"><div className="text-[11px] text-muted-foreground">{l}</div>{given(n, d)}</div>))}</div>
              <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground"><span>{g.student_count} students</span>{chip(g)}</div>
            </div>))}</div>
          {sorted.length > 8 && !showAll && <Button variant="outline" size="sm" className="mt-3" onClick={() => setShowAll(true)}>Show All Classes</Button>}
        </>)}
      </Card>

      <Card ref={section2} className={`p-4 sm:p-5 scroll-mt-4 ${shimmer}`}>
        {head("Students Falling Behind", open2, () => setOpen2(!open2))}
        {open2 && <>
          <div className="mt-3 flex flex-wrap gap-1" role="tablist">{([{ key: "all", label: "All Categories" }, ...CATS] as { key: Cat; label: string }[]).map((c) => (
            <Button key={c.key} role="tab" aria-selected={cat === c.key} size="sm" variant={cat === c.key ? "default" : "outline"} onClick={() => setCat(c.key)}>{c.label}</Button>))}</div>
          <div className="mt-3 grid gap-2 sm:flex sm:flex-wrap">
            <select aria-label="Class filter" className={selectCls} value={group} onChange={(e) => setGroup(e.target.value)}>
              <option value="">All Classes</option>{[...realGroups].sort((a, b) => (a.class_name ?? "").localeCompare(b.class_name ?? "")).map((g) => <option key={gkey(g.class_id, g.subject_id)} value={gkey(g.class_id, g.subject_id)}>{g.class_name}{isClassTeacher ? `, ${g.subject_name}` : ""}</option>)}
            </select>
            <Input aria-label="Search students" placeholder="Search student name" value={search} onChange={(e) => setSearch(e.target.value)} className="sm:w-56" />
            <select aria-label="Sort students" className={selectCls} value={sort2} onChange={(e) => setSort2(e.target.value as typeof sort2)}>
              <option value="missing">Most Missing</option><option value="name">Name A to Z</option><option value="class">Class</option></select>
            <Button variant="outline" size="sm" className="sm:ml-auto" disabled={total === 0} onClick={() => void download()}><Download className="size-4 mr-1" />Download CSV</Button>
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-xs">
            <span className={`rounded px-1.5 ${toneCls.zero}`}>None done</span><span className={`rounded px-1.5 ${toneCls.partial}`}>Some missing</span>
            <span className={`rounded px-1.5 ${toneCls.full}`}>All done</span><span className="text-muted-foreground">– Nothing given yet</span>
          </div>
          {rows.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">{group || search.trim() || cat !== "all" ? <>No results for these filters. <Button variant="link" size="sm" onClick={clearFilters}>Clear Filters</Button></> : realGroups.length ? "Every student is up to date in this term." : ""}</p>
          ) : <>
            <table className="mt-3 hidden w-full text-sm md:table">
              <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-2">Student</th><th>Class</th><th>Homework</th><th>Classwork</th><th>Class Tests</th><th>Total Missing</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.student_id + (r.subject_id ?? "")} className="border-t align-top">
                  <td className="py-3"><Link to="/class/$classId" params={{ classId: r.class_id }} search={classSearch(r.class_id, r.subject_id, r.student_id)} className="font-medium text-primary hover:underline">{r.student_name}</Link></td>
                  <td className="py-3"><div>{r.class_name}</div>{isClassTeacher && <div className="text-xs text-muted-foreground">{r.subject_name}</div>}</td>
                  <td className="py-3">{countCell(r.homework_count, r.homework_given, r.homework_short)}</td>
                  <td className="py-3">{countCell(r.classwork_count, r.classwork_given, r.classwork_short)}</td>
                  <td className="py-3">{countCell(r.class_test_count, r.class_test_given, r.class_test_short)}</td>
                  <td className="py-3 font-semibold tabular-nums">{r.total_missing}</td>
                </tr>))}</tbody>
            </table>
            <div className="mt-3 grid gap-3 md:hidden">{rows.map((r) => (
              <Link key={r.student_id + (r.subject_id ?? "")} to="/class/$classId" params={{ classId: r.class_id }} search={classSearch(r.class_id, r.subject_id, r.student_id)} className="block rounded-lg border p-3">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><div className="min-w-0"><div className="font-medium truncate">{r.student_name}</div><div className="text-xs text-muted-foreground truncate">{r.class_name}{isClassTeacher ? ` · ${r.subject_name}` : ""}</div></div>
                  <div className="text-right"><div className="text-lg font-bold tabular-nums">{r.total_missing}</div><div className="text-[10px] text-muted-foreground">missing</div></div></div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-xs">{([["Homework", r.homework_count, r.homework_given, r.homework_short], ["Classwork", r.classwork_count, r.classwork_given, r.classwork_short], ["Class Tests", r.class_test_count, r.class_test_given, r.class_test_short]] as const).map(([l, c, g, s]) => (
                  <div key={l} className="min-w-0"><div className="text-[11px] text-muted-foreground">{l}</div>{countCell(c, g, s)}</div>))}</div>
              </Link>))}</div>
            {total > rows.length && <Button variant="outline" size="sm" className="mt-3" onClick={() => setLimit(limit + 25)}>Show More</Button>}
          </>}
        </>}
      </Card>
    </section>
  );
}
