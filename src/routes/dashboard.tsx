import { createFileRoute, Link } from "@tanstack/react-router";
import { Protected } from "@/components/Protected";
import { useAuth } from "@/lib/auth";
import { groupedActivity } from "@/lib/activityOverview";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { InlineEdit } from "@/components/InlineEdit";
import { gradeSuggestions } from "@/lib/lesson-planner/model";
import { Label } from "@/components/ui/label";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ActivityOverview } from "@/components/ActivityOverview";
import { RecentEntriesPanel } from "@/components/RecentEntriesPanel";
import { toast } from "sonner";
import { safeMsg } from "@/lib/safe-error";
import { Plus, Trash2, Users, ArrowRight, Pencil, BookOpen, ClipboardList, Award, Archive, ArchiveRestore } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";


export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [{ title: 'Classes | MarkBook' }, { name: "description", content: 'View your classes, recent marks and student activity.' }, { property: "og:title", content: 'Classes | MarkBook' }, { property: "og:description", content: 'View your classes, recent marks and student activity.' }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => (
    <Protected>
      <DashboardPage />
    </Protected>
  ),
});

type ClassRow = {
  id: string;
  name: string;
  created_at: string;
  is_archived: boolean;
  grade_level: string | null;
  stream: string | null;
  student_count?: number;
};

type ClassActivity = {
  homework: number;
  classwork: number;
  class_test: number;
  examDone: boolean;
};

type Term = { id: string; term_name: string; academic_year: string; is_active: boolean };

function DashboardPage() {
  const { user, profile } = useAuth();
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [activity, setActivity] = useState<Record<string, ClassActivity>>({});
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newGrade, setNewGrade] = useState("");
  const [newStream, setNewStream] = useState("");
  const [editingClass, setEditingClass] = useState<ClassRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<ClassRow | null>(null);
  const [terms, setTerms] = useState<Term[]>([]);
  const [selectedTerm, setSelectedTerm] = useState<string>("");

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const [{ data, error }, { data: termsData }] = await Promise.all([
      supabase
        .from("classes")
        .select("id, name, created_at, is_archived, grade_level, stream, students(count)")
        .order("created_at", { ascending: false }),
      supabase
        .from("academic_terms")
        .select("id, term_name, academic_year, is_active")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
    ]);
    if (error) toast.error(safeMsg(error));
    setClasses(
      (data ?? []).map((c: any) => ({
        id: c.id,
        name: c.name,
        created_at: c.created_at,
        is_archived: c.is_archived,
        grade_level: c.grade_level,
        stream: c.stream,
        student_count: c.students?.[0]?.count ?? 0,
      })),
    );
    const ts = (termsData as Term[]) ?? [];
    setTerms(ts);
    const active = ts.find((t) => t.is_active);
    if (active) setSelectedTerm(active.id);
    else if (ts.length > 0) setSelectedTerm(ts[0].id);
    else setSelectedTerm("");
    setLoading(false);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const loadActivity = async (classIds: string[]) => {
    if (classIds.length === 0) {
      setActivity({});
      return;
    }
    const { data: studs } = await supabase
      .from("students")
      .select("id, class_id")
      .in("class_id", classIds);
    const map: Record<string, ClassActivity> = {};
    classIds.forEach((id) => (map[id] = { homework: 0, classwork: 0, class_test: 0, examDone: false }));
    const sidToClass = new Map<string, string>();
    (studs ?? []).forEach((s: any) => sidToClass.set(s.id, s.class_id));
    const sids = (studs ?? []).map((s: any) => s.id);
    if (sids.length > 0) {
      const ct = profile?.role === "class_teacher";
      let sq = supabase.from("score_entries").select("student_id, category, subject_id").in("student_id", sids);
      if (!ct) sq = sq.is("subject_id", null);
      const [{ data: scores }, { data: exams }] = await Promise.all([
        sq,
        supabase.from("exam_scores").select("student_id").in("student_id", sids),
      ]);
      for (const cid of classIds) {
        const ids = sids.filter((id: string) => sidToClass.get(id) === cid);
        const g = groupedActivity(ids, (scores ?? []).filter((s: any) => sidToClass.get(s.student_id) === cid).map((s: any) => ({ student_id: s.student_id, category: s.category, group: s.subject_id ?? "" })));
        map[cid] = { ...map[cid]!, ...g.given };
      }
      (exams ?? []).forEach((e: any) => {
        const cid = sidToClass.get(e.student_id);
        if (cid && map[cid]) map[cid].examDone = true;
      });
    }
    setActivity(map);
  };

  useEffect(() => {
    const ids = classes.map((c) => c.id);
    void loadActivity(ids);
    if (ids.length === 0) return;
    const channel = supabase
      .channel("dash-activity")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "score_entries" },
        () => void loadActivity(ids),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "exam_scores" },
        () => void loadActivity(ids),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [classes]);

  const create = async () => {
    if (!user) return;
    const name = newName.trim();
    if (!name) {
      toast.error("Please enter a class name");
      return;
    }
    if (name.length > 60) {
      toast.error("Maximum 60 characters");
      return;
    }
    if (terms.length === 0) {
      toast.error("Create an academic term in Settings before creating a class.");
      return;
    }
    if (!selectedTerm) {
      toast.error("Select an academic term");
      return;
    }
    setBusy(true);
    const { error } = await supabase
      .from("classes")
      .insert({ user_id: user.id, name, term_id: selectedTerm, grade_level: newGrade.trim() || null, stream: newStream.trim() || null });
    setBusy(false);
    if (error) {
      toast.error(safeMsg(error));
      return;
    }
    toast.success("Class created");
    setCreateOpen(false);
    setNewName("");
    setNewGrade("");
    setNewStream("");
    void load();
  };

  const rename = async (id: string, name: string) => {
    const { error } = await supabase.from("classes").update({ name }).eq("id", id);
    if (error) {
      toast.error(safeMsg(error));
      throw error;
    }
    toast.success("Class renamed");
    void load();
  };

  const del = async () => {
    if (!confirmDelete) return;
    const { error } = await supabase.from("classes").delete().eq("id", confirmDelete.id);
    if (error) {
      toast.error(safeMsg(error));
      return;
    }
    toast.success("Class deleted");
    setConfirmDelete(null);
    void load();
  };

  const toggleArchive = async (row: ClassRow) => {
    const { error } = await supabase.from("classes").update({ is_archived: !row.is_archived }).eq("id", row.id);
    if (error) { toast.error(safeMsg(error)); return; }
    setClasses((current) => current.map((item) => item.id === row.id ? { ...item, is_archived: !row.is_archived } : item));
    toast.success(row.is_archived ? "Class restored" : "Class archived");
  };

  const editClass = async () => {
    if (!editingClass || !editingClass.name.trim()) return;
    setBusy(true);
    const { error } = await supabase.from("classes").update({ name: editingClass.name.trim(), grade_level: editingClass.grade_level?.trim() || null, stream: editingClass.stream?.trim() || null }).eq("id", editingClass.id);
    setBusy(false);
    if(error) {toast.error(safeMsg(error));return;}
    setEditingClass(null);void load();
  };

  return (
    <>
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold">Classes</h1>
          <p className="text-muted-foreground mt-1">
            {profile?.role === "class_teacher"
              ? "Create classes, manage students, and record marks across subjects."
              : `Recording marks for ${profile?.subject_name ?? "your subject"}.`}
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4 mr-1.5" />
          New class
        </Button>
      </div>

      {user && <ActivityOverview userId={user.id} isClassTeacher={profile?.role === "class_teacher"} />}

      <div className="mt-8">
        {loading ? (
          <div className="text-muted-foreground">Loading classes…</div>
        ) : classes.length === 0 ? (
          <Card className="p-12 text-center border-dashed">
            <div className="h-16 w-16 mx-auto rounded-full bg-primary-soft text-primary flex items-center justify-center">
              <Users className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-lg font-semibold">No classes yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Create your first class to start adding students and marks.
            </p>
            <Button className="mt-5" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4 mr-1.5" /> Create your first class
            </Button>
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {classes.map((c) => (
              <Card key={c.id} className="p-5 hover:shadow-md transition group">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <InlineEdit
                      value={c.name}
                      onSave={(v) => rename(c.id, v)}
                      className="text-lg font-semibold"
                    />
                    <div className="mt-1 text-sm text-muted-foreground">
                      {c.student_count ?? 0} student{(c.student_count ?? 0) === 1 ? "" : "s"}
                      {c.is_archived && " · Archived"}
                      {c.grade_level && <span className="block">{c.grade_level}{c.stream ? ` · ${c.stream}` : ""}</span>}
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" aria-label="Edit class" title="Edit class" onClick={() => setEditingClass({ ...c })}><Pencil className="size-4" /></Button>
                  <Button type="button" size="icon" variant="ghost" onClick={() => void toggleArchive(c)}
                    title={c.is_archived ? "Restore class" : "Archive class"}
                    aria-label={c.is_archived ? "Restore class" : "Archive class"}>
                    {c.is_archived ? <ArchiveRestore /> : <Archive />}
                  </Button>
                  <button
                    onClick={() => setConfirmDelete(c)}
                    className="opacity-0 group-hover:opacity-100 transition rounded p-1.5 hover:bg-destructive/10 text-destructive"
                    aria-label="Delete class"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                {(() => {
                  const a = activity[c.id] ?? { homework: 0, classwork: 0, class_test: 0, examDone: false };
                  return (
                    <div className="mt-3 flex items-center gap-3 flex-wrap text-xs">
                      <span className="inline-flex items-center gap-1 text-muted-foreground" title="Homework given (highest count of any student)">
                        <Pencil className="h-3.5 w-3.5 text-sky-500" />
                        <span className="font-semibold text-foreground tabular-nums">{a.homework}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-muted-foreground" title="Classwork given (highest count of any student)">
                        <BookOpen className="h-3.5 w-3.5 text-indigo-500" />
                        <span className="font-semibold text-foreground tabular-nums">{a.classwork}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-muted-foreground" title="Class tests given (highest count of any student)">
                        <ClipboardList className="h-3.5 w-3.5 text-violet-500" />
                        <span className="font-semibold text-foreground tabular-nums">{a.class_test}</span>
                      </span>
                      <span
                        className={
                          "inline-flex items-center gap-1 " +
                          (a.examDone
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-muted-foreground")
                        }
                        title="Exam status"
                      >
                        <Award className="h-3.5 w-3.5" />
                        <span className="font-semibold tabular-nums">{a.examDone ? "Done" : "Pending"}</span>
                      </span>
                      {profile?.role === "class_teacher" && (
                        <span className="ml-auto text-[10px] uppercase tracking-wider text-muted-foreground">
                          All Subjects
                        </span>
                      )}
                    </div>
                  );
                })()}
                <Link
                  to="/class/$classId"
                  params={{ classId: c.id }}
                  className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                >
                  Open class <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Card>
            ))}
          </div>
        )}
      </div>

      {!loading && classes.length > 0 && (
        <RecentEntriesPanel
          classes={classes.map((c) => ({ id: c.id, name: c.name }))}
          onChanged={() => void loadActivity(classes.map((c) => c.id))}
        />
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create new class</DialogTitle>
            <DialogDescription>Give your class a clear name.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Year 6 Blue"
              maxLength={60}
              onKeyDown={(e) => e.key === "Enter" && create()}
            />
            <datalist id="class-grade-options">{gradeSuggestions.map(g => <option key={g} value={g} />)}</datalist>
            <div className="grid grid-cols-2 gap-3">
              <Label className="space-y-2">Grade<Input aria-label="Class grade" list="class-grade-options" value={newGrade} onChange={e => setNewGrade(e.target.value)} /></Label>
              <Label className="space-y-2">Stream (optional)<Input aria-label="Class stream" value={newStream} onChange={e => setNewStream(e.target.value)} /></Label>
            </div>
            {terms.length === 0 ? (
              <div className="text-sm rounded-md border border-warning/40 bg-warning/10 text-warning-foreground p-3">
                You have no academic terms yet.{" "}
                <Link to="/settings" className="underline font-medium">Go to Settings</Link> to
                create one before creating a class.
              </div>
            ) : (
              <div>
                <label className="text-xs text-muted-foreground">Academic term</label>
                <select
                  value={selectedTerm}
                  onChange={(e) => setSelectedTerm(e.target.value)}
                  className="mt-1 w-full h-9 rounded-md border border-input bg-card px-2 text-sm"
                >
                  {terms.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.term_name}, {t.academic_year}{t.is_active ? " (active)" : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={create} disabled={busy}>
              {busy ? "Creating…" : "Create class"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingClass} onOpenChange={open => !open && setEditingClass(null)}><DialogContent><DialogHeader><DialogTitle>Edit class</DialogTitle></DialogHeader>
        {editingClass && <div className="space-y-3">
          <Label className="block space-y-2">Class name<Input value={editingClass.name} onChange={e => setEditingClass({ ...editingClass, name: e.target.value })} /></Label>
          <Label className="block space-y-2">Grade<Input aria-label="Edit class grade" list="edit-grade-options" value={editingClass.grade_level ?? ""} onChange={e => setEditingClass({ ...editingClass, grade_level: e.target.value })} /></Label>
          <datalist id="edit-grade-options">{gradeSuggestions.map(g => <option key={g} value={g} />)}</datalist>
          <Label className="block space-y-2">Stream (optional)<Input aria-label="Edit class stream" value={editingClass.stream ?? ""} onChange={e => setEditingClass({ ...editingClass, stream: e.target.value })} /></Label>
        </div>}
        <DialogFooter><Button variant="outline" onClick={() => setEditingClass(null)}>Cancel</Button><Button disabled={busy || !editingClass?.name.trim()} onClick={() => void editClass()}>Save class</Button></DialogFooter>
      </DialogContent></Dialog>

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(o) => !o && setConfirmDelete(null)}
        title={`Delete ${confirmDelete?.name ?? "class"}?`}
        description="All students, subjects, and marks in this class will be permanently removed. This cannot be undone."
        confirmText="Delete class"
        onConfirm={del}
      />
    </>
  );
}
