import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Archive, ArchiveRestore, ArrowRight, MoreHorizontal, Pencil, Pin, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Protected } from "@/components/Protected";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { RecentEntriesPanel } from "@/components/RecentEntriesPanel";
import { BehindPanel, PerformancePanel, PlannerPanel, TipPanel } from "@/components/DashboardPanels";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { gradeSuggestions } from "@/lib/lesson-planner/model";
import { safeMsg } from "@/lib/safe-error";
import { analyticsResult } from "@/lib/analytics";
import { activityByClass, behindByClass, combineBehind, firstName, greeting, visibleClasses, type ActivityGroup, type BehindCategory, type BehindStudent, type ClassFilter, type ClassSort, type DashboardClass } from "@/lib/dashboard";

const description = "Your MarkBook dashboard: classes, marks completion, class performance, students behind, lesson plans, and recent activity.";
export const Route = createFileRoute("/dashboard")({
  validateSearch: (raw): { view?: "archived" } => ({ ...(raw.view === "archived" ? { view: "archived" } : {}) }),
  head: () => ({ meta: [{ title: "Dashboard | MarkBook" }, { name: "description", content: description }, { property: "og:title", content: "Dashboard | MarkBook" }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => <Protected><DashboardPage /></Protected>,
});

type Term = { id: string; term_name: string; academic_year: string; is_active: boolean };
type AnalyticsData = ReturnType<typeof analyticsResult.parse>;
const emptyActivity = { homework: 0, classwork: 0, class_test: 0, subjects: [] as string[] };

function DashboardPage() {
  const { user, profile } = useAuth();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/dashboard" });
  const archivedOnly = search.view === "archived";
  const isClassTeacher = profile?.role === "class_teacher";
  const [classes, setClasses] = useState<DashboardClass[]>([]);
  const [terms, setTerms] = useState<Term[]>([]);
  const [groups, setGroups] = useState<ActivityGroup[]>([]);
  const [behind, setBehind] = useState<BehindStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [activityLoading, setActivityLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newGrade, setNewGrade] = useState("");
  const [newStream, setNewStream] = useState("");
  const [editingClass, setEditingClass] = useState<DashboardClass | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<DashboardClass | null>(null);
  const [createTerm, setCreateTerm] = useState("");
  const [filter, setFilter] = useState<ClassFilter>("all");
  const [sort, setSort] = useState<ClassSort>("behind");
  const [pinned, setPinned] = useState<string[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [performanceTerm, setPerformanceTerm] = useState("");
  const [performanceSubject, setPerformanceSubject] = useState("");
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [behindCategory, setBehindCategory] = useState<BehindCategory>("all");
  const [membershipRevision, setMembershipRevision] = useState(0);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const [{ data, error }, { data: termsData, error: termsError }] = await Promise.all([
      supabase.from("classes").select("id, name, created_at, is_archived, grade_level, stream, term_id, students(count)").order("created_at", { ascending: false }),
      supabase.from("academic_terms").select("id, term_name, academic_year, is_active").eq("user_id", user.id).order("created_at", { ascending: false }),
    ]);
    if (error || termsError) toast.error(safeMsg(error ?? termsError));
    setClasses((data ?? []).map((row) => ({ id: row.id, name: row.name, created_at: row.created_at, is_archived: row.is_archived, grade_level: row.grade_level, stream: row.stream, term_id: row.term_id, student_count: row.students[0]?.count ?? 0 })));
    const nextTerms = (termsData as Term[]) ?? [];
    setTerms(nextTerms);
    const active = nextTerms.find((item) => item.is_active) ?? nextTerms[0];
    setCreateTerm((current) => nextTerms.some((item) => item.id === current) ? current : active?.id ?? "");
    setPerformanceTerm((current) => nextTerms.some((item) => item.id === current) ? current : active?.id ?? "");
    setLoading(false);
  }, [user]);

  const loadActivity = useCallback(async () => {
    if (!user || terms.length === 0) { setGroups([]); setBehind([]); setActivityLoading(false); return; }
    setActivityLoading(true);
    const results = await Promise.all(terms.map(async (item) => {
      const [groupResult, behindResult] = await Promise.all([
        supabase.rpc("class_activity_overview", { _term: item.id, _subject: null, _include_archived: true, _class_teacher: isClassTeacher } as never),
        supabase.rpc("students_behind", { _term: item.id, _subject: null, _include_archived: true, _class_teacher: isClassTeacher, _category: "all", _search: "", _sort: "missing", _limit: 100000, _offset: 0 } as never),
      ]);
      if (groupResult.error || behindResult.error) toast.error("Could not load class activity.");
      return { groups: (groupResult.data as ActivityGroup[] | null) ?? [], behind: (behindResult.data as BehindStudent[] | null) ?? [] };
    }));
    setGroups(results.flatMap((result) => result.groups));
    setBehind(results.flatMap((result) => result.behind));
    setActivityLoading(false);
  }, [user, terms, isClassTeacher]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { void loadActivity(); }, [loadActivity]);
  useEffect(() => {
    const refresh = () => { void load(); void loadActivity(); setMembershipRevision((value) => value + 1); };
    window.addEventListener("markbook:activity-changed", refresh);
    return () => window.removeEventListener("markbook:activity-changed", refresh);
  }, [load, loadActivity]);
  useEffect(() => {
    if (!user) return;
    const channel = supabase.channel("dashboard-activity").on("postgres_changes", { event: "*", schema: "public", table: "score_entries" }, () => { void loadActivity(); window.dispatchEvent(new Event("markbook:activity-changed")); }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [user?.id, loadActivity]);
  useEffect(() => {
    if (!user) return;
    try { const value = JSON.parse(window.localStorage.getItem(`markbook.pinned_classes.${user.id}`) ?? "[]"); setPinned(Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []); } catch { setPinned([]); }
  }, [user?.id]);
  useEffect(() => { setFilter("all"); setShowAll(false); }, [archivedOnly]);

  useEffect(() => {
    if (!performanceTerm) { setAnalytics(null); setAnalyticsLoading(false); return; }
    let live = true;
    setAnalyticsLoading(true);
    void supabase.rpc("class_analytics", { _term_id: performanceTerm, _include_archived: false, _subject: isClassTeacher && performanceSubject ? performanceSubject : undefined }).then(({ data, error }) => {
      if (!live) return;
      if (error) { toast.error("Could not load class performance."); setAnalytics(null); }
      else setAnalytics(data ? analyticsResult.parse(data) : null);
      setAnalyticsLoading(false);
    });
    return () => { live = false; };
  }, [performanceTerm, performanceSubject, isClassTeacher, membershipRevision]);

  const activeTerm = terms.find((item) => item.is_active) ?? terms[0];
  const activity = useMemo(() => activityByClass(groups), [groups]);
  const behindCounts = useMemo(() => behindByClass(behind), [behind]);
  const allCombinedBehind = useMemo(() => combineBehind(behind), [behind]);
  const scopedClassIds = useMemo(() => new Set(classes.filter((row) => archivedOnly ? row.is_archived : !row.is_archived).map((row) => row.id)), [classes, archivedOnly]);
  const scopedBehind = useMemo(() => behind.filter((row) => scopedClassIds.has(row.class_id)), [behind, scopedClassIds]);
  const scopedCombined = useMemo(() => combineBehind(scopedBehind, behindCategory), [scopedBehind, behindCategory]);
  const scopedTips = useMemo(() => combineBehind(scopedBehind), [scopedBehind]);
  const visible = useMemo(() => visibleClasses(classes, { archivedOnly, filter, activeTerm: activeTerm?.id ?? "", pinned, sort, behind: behindCounts }), [classes, archivedOnly, filter, activeTerm?.id, pinned, sort, behindCounts]);
  const displayed = showAll ? visible : visible.slice(0, 6);
  const statsClasses = classes.filter((row) => !row.is_archived && row.term_id === activeTerm?.id);
  const completeClasses = statsClasses.filter((row) => { const value = activity[row.id] ?? emptyActivity; return value.homework > 0 && value.classwork > 0 && value.class_test > 0; }).length;
  const attentionCount = new Set(allCombinedBehind.filter((row) => scopedClassIds.has(row.classId)).map((row) => `${row.classId}:${row.studentId}`)).size;

  const togglePin = (id: string) => {
    if (!user) return;
    setPinned((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      window.localStorage.setItem(`markbook.pinned_classes.${user.id}`, JSON.stringify(next));
      return next;
    });
  };

  const create = async () => {
    if (!user) return;
    const name = newName.trim();
    if (!name) return toast.error("Please enter a class name");
    if (name.length > 60) return toast.error("Maximum 60 characters");
    if (terms.length === 0) return toast.error("Create an academic term in Settings before creating a class.");
    if (!createTerm) return toast.error("Select an academic term");
    setBusy(true);
    const { error } = await supabase.from("classes").insert({ user_id: user.id, name, term_id: createTerm, grade_level: newGrade.trim() || null, stream: newStream.trim() || null });
    setBusy(false);
    if (error) return toast.error(safeMsg(error));
    toast.success("Class created");
    setCreateOpen(false);
    setNewName(""); setNewGrade(""); setNewStream("");
    await load();
  };

  const del = async () => {
    if (!confirmDelete) return;
    const { error } = await supabase.from("classes").delete().eq("id", confirmDelete.id);
    if (error) { toast.error(safeMsg(error)); return; }
    toast.success("Class deleted");
    setConfirmDelete(null);
    await load();
  };

  const toggleArchive = async (row: DashboardClass) => {
    const { error } = await supabase.from("classes").update({ is_archived: !row.is_archived }).eq("id", row.id);
    if (error) return toast.error(safeMsg(error));
    setClasses((current) => current.map((item) => item.id === row.id ? { ...item, is_archived: !row.is_archived } : item));
    toast.success(row.is_archived ? "Class restored" : "Class archived");
  };

  const editClass = async () => {
    if (!editingClass || !editingClass.name.trim()) return;
    setBusy(true);
    const { error } = await supabase.from("classes").update({ name: editingClass.name.trim(), grade_level: editingClass.grade_level?.trim() || null, stream: editingClass.stream?.trim() || null }).eq("id", editingClass.id);
    setBusy(false);
    if (error) return toast.error(safeMsg(error));
    setEditingClass(null);
    await load();
  };

  if (!user || !profile) return null;
  const dateLabel = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return <>
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><div className="flex flex-wrap items-center gap-3"><h1 className="text-[28px] font-semibold tracking-tight">{greeting()}, {firstName(profile.full_name)}</h1>{attentionCount > 0 && <Link to="/dashboard" search={{}} hash="students-behind" className="inline-flex items-center gap-1.5 rounded-full bg-warning/10 px-2.5 py-1 text-xs font-medium text-warning-foreground hover:bg-warning/20"><span className="size-1.5 rounded-full bg-warning" />{attentionCount} student{attentionCount === 1 ? "" : "s"} need attention</Link>}</div><p className="mt-1 text-sm text-muted-foreground">{dateLabel}</p></div>
      <Button onClick={() => setCreateOpen(true)}><Plus className="size-4" />New Class</Button>
    </header>

    <Card className="mt-6 grid grid-cols-2 rounded-2xl py-4 shadow-card sm:grid-cols-4 sm:py-5">
      {[{ label: "Classes", value: statsClasses.length }, { label: "Students", value: statsClasses.reduce((sum, row) => sum + row.student_count, 0) }, { label: "Complete marks", value: completeClasses }, { label: "Incomplete marks", value: Math.max(0, statsClasses.length - completeClasses) }].map((item, index) => <div key={item.label} className={`px-5 py-2 ${index > 0 ? "border-l" : ""} ${index === 2 ? "border-l-0 sm:border-l" : ""}`}><dt className="text-xs text-muted-foreground">{item.label}</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{item.value}</dd></div>)}
    </Card>

    <section className="mt-8" aria-labelledby="my-classes-heading">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-baseline gap-2"><h2 id="my-classes-heading" className="text-xl font-semibold">{archivedOnly ? "Archived Classes" : "My Classes"}</h2><span className="text-sm text-muted-foreground tabular-nums">{visible.length}</span></div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg bg-muted p-1">{([{ key: "all", label: "All" }, { key: "pinned", label: "Pinned" }, { key: "term", label: "This term" }] as { key: ClassFilter; label: string }[]).map((item) => <button key={item.key} onClick={() => { setFilter(item.key); setShowAll(false); }} aria-pressed={filter === item.key} className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${filter === item.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>{item.label}</button>)}</div>
          <select aria-label="Sort classes" className="h-9 rounded-md border border-input bg-card px-2 text-xs" value={sort} onChange={(event) => setSort(event.target.value as ClassSort)}><option value="behind">Sort: Most behind</option><option value="name">Sort: Class name</option><option value="students">Sort: Most students</option></select>
        </div>
      </div>
      {loading ? <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-60 animate-pulse rounded-2xl bg-muted" />)}</div> : visible.length === 0 ? <Card className="mt-4 rounded-2xl border-dashed p-10 text-center shadow-none"><Users className="mx-auto size-7 text-muted-foreground" /><h3 className="mt-3 font-semibold">{archivedOnly ? "No archived classes" : filter === "pinned" ? "No pinned classes" : "No classes here"}</h3><p className="mt-1 text-sm text-muted-foreground">{archivedOnly ? "Archive a class from its menu and it will appear here." : filter === "pinned" ? "Use the pin on any class card to keep it here." : "Create your first class to start adding students and marks."}</p>{!archivedOnly && filter === "all" && <Button className="mt-5" onClick={() => setCreateOpen(true)}><Plus className="size-4" />Create your first class</Button>}</Card> : <div className={`mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 ${activityLoading ? "opacity-70" : ""}`}>
        {displayed.map((row) => {
          const value = activity[row.id] ?? emptyActivity;
          const behindCount = behindCounts[row.id] ?? 0;
          const isPinned = pinned.includes(row.id);
          const subject = value.subjects.length === 1 ? value.subjects[0] : value.subjects.length > 1 ? "All subjects" : profile.subject_name ?? "All subjects";
          return <Card key={row.id} className="group flex min-h-60 flex-col rounded-2xl p-5 shadow-card-elevated transition hover:-translate-y-0.5">
            <div className="flex items-start gap-1"><h3 className="min-w-0 flex-1 break-words text-[17px] font-semibold leading-6">{row.name}</h3><button onClick={() => togglePin(row.id)} aria-label={isPinned ? `Unpin ${row.name}` : `Pin ${row.name}`} title={isPinned ? "Unpin class" : "Pin class"} className={`rounded-md p-1.5 ${isPinned ? "text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}><Pin className={`size-4 ${isPinned ? "fill-current" : ""}`} /></button><DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-7" aria-label={`Actions for ${row.name}`}><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onClick={() => setEditingClass({ ...row })}><Pencil />Edit class</DropdownMenuItem><DropdownMenuItem onClick={() => void toggleArchive(row)}>{row.is_archived ? <ArchiveRestore /> : <Archive />}{row.is_archived ? "Restore class" : "Archive class"}</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem className="text-destructive" onClick={() => setConfirmDelete(row)}><Trash2 />Delete class</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div>
            <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground"><span className="rounded-full bg-muted px-2.5 py-1">{subject}</span><span className="tabular-nums">{row.student_count} student{row.student_count === 1 ? "" : "s"}</span></div>
            <dl className="mt-5 grid grid-cols-3 border-t pt-5">{([{ label: "Homework", value: value.homework }, { label: "Classwork", value: value.classwork }, { label: "Tests", value: value.class_test }]).map((item) => <div key={item.label}><dt className="text-xs text-muted-foreground">{item.label}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{item.value > 0 ? item.value : <span className="text-xs font-normal text-muted-foreground">None yet</span>}</dd></div>)}</dl>
            <div className="mt-auto flex items-center justify-between gap-2 pt-5"><Link to="/dashboard" search={{}} hash="students-behind" className={`rounded-full px-2.5 py-1 text-xs font-medium ${behindCount > 0 ? "bg-warning/10 text-warning-foreground" : "bg-success/10 text-success"}`}>{behindCount > 0 ? `${behindCount} behind` : "Up to date"}</Link><Link to="/class/$classId" params={{ classId: row.id }} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">Open class <ArrowRight className="size-4" /></Link></div>
          </Card>;
        })}
      </div>}
      {visible.length > 6 && <div className="mt-4 text-right"><button onClick={() => setShowAll((value) => !value)} className="text-sm font-medium text-primary hover:underline">{showAll ? "Show fewer classes" : "View all classes"}</button></div>}
    </section>

    <div className="mt-8 grid min-w-0 gap-6 xl:grid-cols-12">
      <div className="min-w-0 xl:col-span-8"><PerformancePanel terms={terms} term={performanceTerm} onTerm={setPerformanceTerm} bySubject={isClassTeacher} subject={performanceSubject} onSubject={setPerformanceSubject} data={analytics} loading={analyticsLoading} /></div>
      <div className="grid min-w-0 gap-6 xl:col-span-4"><PlannerPanel userId={user.id} /><TipPanel rows={scopedTips} classes={classes} /></div>
    </div>
    <div className="mt-8 grid min-w-0 items-start gap-6 xl:grid-cols-12"><div className="min-w-0 xl:col-span-7"><BehindPanel rows={scopedCombined} rawRows={scopedBehind} category={behindCategory} onCategory={setBehindCategory} /></div><div className="min-w-0 xl:col-span-5"><RecentEntriesPanel classes={classes.map((row) => ({ id: row.id, name: row.name }))} onChanged={() => void loadActivity()} /></div></div>

    <Dialog open={createOpen} onOpenChange={setCreateOpen}><DialogContent><DialogHeader><DialogTitle>Create new class</DialogTitle><DialogDescription>Give your class a clear name.</DialogDescription></DialogHeader><div className="space-y-3"><Input autoFocus value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="e.g. Year 6 Blue" maxLength={60} onKeyDown={(event) => event.key === "Enter" && void create()} /><datalist id="class-grade-options">{gradeSuggestions.map((grade) => <option key={grade} value={grade} />)}</datalist><div className="grid grid-cols-2 gap-3"><Label className="space-y-2">Grade<Input aria-label="Class grade" list="class-grade-options" value={newGrade} onChange={(event) => setNewGrade(event.target.value)} /></Label><Label className="space-y-2">Stream (optional)<Input aria-label="Class stream" value={newStream} onChange={(event) => setNewStream(event.target.value)} /></Label></div>{terms.length === 0 ? <div className="rounded-md border border-warning/40 bg-warning/10 p-3 text-sm text-warning-foreground">You have no academic terms yet. <Link to="/settings" className="font-medium underline">Go to Settings</Link> to create one before creating a class.</div> : <div><label className="text-xs text-muted-foreground" htmlFor="new-class-term">Academic term</label><select id="new-class-term" value={createTerm} onChange={(event) => setCreateTerm(event.target.value)} className="mt-1 h-9 w-full rounded-md border border-input bg-card px-2 text-sm">{terms.map((item) => <option key={item.id} value={item.id}>{item.term_name}, {item.academic_year}{item.is_active ? " (active)" : ""}</option>)}</select></div>}</div><DialogFooter><Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button><Button onClick={() => void create()} disabled={busy}>{busy ? "Creating…" : "Create class"}</Button></DialogFooter></DialogContent></Dialog>

    <Dialog open={!!editingClass} onOpenChange={(open) => !open && setEditingClass(null)}><DialogContent><DialogHeader><DialogTitle>Edit class</DialogTitle></DialogHeader>{editingClass && <div className="space-y-3"><Label className="block space-y-2">Class name<Input value={editingClass.name} onChange={(event) => setEditingClass({ ...editingClass, name: event.target.value })} /></Label><Label className="block space-y-2">Grade<Input aria-label="Edit class grade" list="edit-grade-options" value={editingClass.grade_level ?? ""} onChange={(event) => setEditingClass({ ...editingClass, grade_level: event.target.value })} /></Label><datalist id="edit-grade-options">{gradeSuggestions.map((grade) => <option key={grade} value={grade} />)}</datalist><Label className="block space-y-2">Stream (optional)<Input aria-label="Edit class stream" value={editingClass.stream ?? ""} onChange={(event) => setEditingClass({ ...editingClass, stream: event.target.value })} /></Label></div>}<DialogFooter><Button variant="outline" onClick={() => setEditingClass(null)}>Cancel</Button><Button disabled={busy || !editingClass?.name.trim()} onClick={() => void editClass()}>Save class</Button></DialogFooter></DialogContent></Dialog>
    <ConfirmDialog open={!!confirmDelete} onOpenChange={(open) => !open && setConfirmDelete(null)} title={`Delete ${confirmDelete?.name ?? "class"}?`} description="All students, subjects, and marks in this class will be permanently removed. This cannot be undone." confirmText="Delete class" onConfirm={del} />
  </>;
}
