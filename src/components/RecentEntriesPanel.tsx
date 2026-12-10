import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { safeMsg } from "@/lib/safe-error";
import { Trash2 } from "lucide-react";
import { relativeTime } from "@/lib/dashboard";
import { moveNoticesSchema } from "@/lib/studentMove";

type ClassOpt = { id: string; name: string };
type ActivityItem = { id: string; text: string; classId: string; createdAt: string };

const CATEGORY: Record<string, string> = { classwork: "Classwork", class_test: "Class Test", homework: "Homework" };
const relation = <T,>(value: T | T[] | null): T | null => Array.isArray(value) ? value[0] ?? null : value;

export function RecentEntriesPanel({ classes, onChanged }: { classes: ClassOpt[]; onChanged?: () => void }) {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [delOpen, setDelOpen] = useState(false);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [classId, setClassId] = useState("");
  const [count, setCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [scores, calculations, students, moves] = await Promise.all([
      supabase.from("score_entries").select("id, category, test_number, created_at, students(name, classes(id, name))").order("created_at", { ascending: false }).limit(5),
      supabase.from("calculated_results").select("id, calculated_at, students(name, classes(id, name))").order("calculated_at", { ascending: false }).limit(5),
      supabase.from("students").select("id, name, created_at, classes(id, name)").order("created_at", { ascending: false }).limit(5),
      supabase.rpc("recent_student_moves"),
    ]);
    const events: ActivityItem[] = [];
    const parsedMoves = moveNoticesSchema.safeParse(moves.data);
    if (!moves.error && parsedMoves.success) for (const event of parsedMoves.data) events.push({ id: `move-${event.id}`, text: event.message, classId: event.target_id, createdAt: event.created_at });
    for (const row of scores.data ?? []) {
      const student = relation(row.students);
      const klass = relation(student?.classes ?? null);
      if (!klass) continue;
      const category = CATEGORY[row.category] ?? row.category;
      events.push({ id: `score-${row.id}`, text: `${category}${row.test_number ? ` ${row.test_number}` : ""} score added for ${student?.name ?? "a student"} · ${klass.name}`, classId: klass.id, createdAt: row.created_at });
    }
    for (const row of calculations.data ?? []) {
      const student = relation(row.students);
      const klass = relation(student?.classes ?? null);
      if (!klass) continue;
      events.push({ id: `calc-${row.id}`, text: `Grades calculated for ${student?.name ?? "a student"} · ${klass.name}`, classId: klass.id, createdAt: row.calculated_at });
    }
    for (const row of students.data ?? []) {
      const klass = relation(row.classes);
      if (!klass) continue;
      events.push({ id: `student-${row.id}`, text: `${row.name} added to ${klass.name}`, classId: klass.id, createdAt: row.created_at });
    }
    setItems(events.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 5));
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load, classes.length]);
  useEffect(() => {
    const refresh = () => { void load(); };
    window.addEventListener("markbook:activity-changed", refresh);
    return () => window.removeEventListener("markbook:activity-changed", refresh);
  }, [load]);

  const range = () => {
    const start = new Date(`${date}T00:00:00`);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return { start: start.toISOString(), end: end.toISOString() };
  };

  const studentIdsFor = async (cid: string) => {
    const { data } = await supabase.from("students").select("id").eq("class_id", cid);
    return (data ?? []).map((student) => student.id);
  };

  useEffect(() => {
    if (!delOpen || !date) return;
    let cancelled = false;
    void (async () => {
      const { start, end } = range();
      let query = supabase.from("score_entries").select("id", { count: "exact", head: true }).gte("created_at", start).lt("created_at", end);
      if (classId) {
        const ids = await studentIdsFor(classId);
        if (ids.length === 0) return !cancelled && setCount(0);
        query = query.in("student_id", ids);
      }
      const { count: total } = await query;
      if (!cancelled) setCount(total ?? 0);
    })();
    return () => { cancelled = true; };
  }, [delOpen, date, classId]);

  const doDelete = async () => {
    if (!count) return;
    setBusy(true);
    const { start, end } = range();
    let query = supabase.from("score_entries").delete().gte("created_at", start).lt("created_at", end);
    if (classId) query = query.in("student_id", await studentIdsFor(classId));
    const { error } = await query;
    setBusy(false);
    if (error) return toast.error(safeMsg(error));
    toast.success(`Deleted ${count} entr${count === 1 ? "y" : "ies"}. Recalculate affected students.`);
    setDelOpen(false);
    void load();
    window.dispatchEvent(new Event("markbook:activity-changed"));
    onChanged?.();
  };

  return <Card id="recent-activity" className="rounded-2xl p-5 shadow-none">
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">Recent Activity</h2>
      <Button size="icon" variant="ghost" title="Delete entries by date" aria-label="Delete entries by date" onClick={() => setDelOpen(true)}><Trash2 className="size-4" /></Button>
    </div>
    {loading ? <p className="text-sm text-muted-foreground">Loading activity…</p> : items.length === 0 ? <p className="text-sm text-muted-foreground">No recent activity yet.</p> : <ol className="relative space-y-4 before:absolute before:bottom-2 before:left-[3px] before:top-2 before:w-px before:bg-border">
      {items.map((item) => <li key={item.id} className="relative pl-5 text-sm"><span className="absolute left-0 top-[7px] size-[7px] rounded-full bg-primary" /><Link to="/class/$classId" params={{ classId: item.classId }} className="block leading-5 hover:text-primary">{item.text}</Link><time className="mt-0.5 block text-xs text-muted-foreground" dateTime={item.createdAt}>{relativeTime(item.createdAt)}</time></li>)}
    </ol>}
    <Dialog open={delOpen} onOpenChange={setDelOpen}>
      <DialogContent>
        <DialogHeader><DialogTitle>Delete entries by date</DialogTitle><DialogDescription>Removes every Classwork, Class Test and Homework entry added on the chosen day. Exam scores are not affected.</DialogDescription></DialogHeader>
        <div className="space-y-3">
          <div><label className="text-xs text-muted-foreground" htmlFor="activity-delete-date">Date added</label><Input id="activity-delete-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></div>
          <div><label className="text-xs text-muted-foreground" htmlFor="activity-delete-class">Class</label><select id="activity-delete-class" value={classId} onChange={(event) => setClassId(event.target.value)} className="mt-1 h-9 w-full rounded-md border border-input bg-card px-2 text-sm"><option value="">All classes</option>{classes.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></div>
          <p className="text-sm">{count === null ? "Counting…" : `${count} entr${count === 1 ? "y" : "ies"} will be deleted.`}</p>
        </div>
        <DialogFooter><Button variant="outline" onClick={() => setDelOpen(false)}>Cancel</Button><Button variant="destructive" onClick={() => void doDelete()} disabled={busy || !count}>{busy ? "Deleting…" : "Delete entries"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </Card>;
}
