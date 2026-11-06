import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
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
import { toast } from "sonner";
import { safeMsg } from "@/lib/safe-error";
import { History, Trash2 } from "lucide-react";

type Recent = {
  id: string;
  category: string;
  score: number;
  total_possible: number;
  created_at: string;
  student: string;
  className: string;
  subject: string | null;
};

const CAT_LABEL: Record<string, string> = {
  classwork: "Classwork",
  class_test: "Class Test",
  homework: "Homework",
};

type ClassOpt = { id: string; name: string };

export function RecentEntriesPanel({ classes, onChanged }: { classes: ClassOpt[]; onChanged?: () => void }) {
  const [items, setItems] = useState<Recent[]>([]);
  const [loading, setLoading] = useState(true);
  const [delOpen, setDelOpen] = useState(false);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [classId, setClassId] = useState("");
  const [count, setCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("score_entries")
      .select("id, category, score, total_possible, created_at, students(name, classes(name)), class_subjects(subject_name)")
      .order("created_at", { ascending: false })
      .limit(10);
    setItems(
      (data ?? []).map((r: any) => ({
        id: r.id,
        category: r.category,
        score: r.score,
        total_possible: r.total_possible,
        created_at: r.created_at,
        student: r.students?.name ?? "Unknown",
        className: r.students?.classes?.name ?? "—",
        subject: r.class_subjects?.subject_name ?? null,
      })),
    );
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, [classes.length]);

  // Build a query for entries added on the chosen day (local time), optionally limited to one class
  const range = () => {
    const start = new Date(`${date}T00:00:00`);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return { start: start.toISOString(), end: end.toISOString() };
  };

  const studentIdsFor = async (cid: string) => {
    const { data } = await supabase.from("students").select("id").eq("class_id", cid);
    return (data ?? []).map((s) => s.id);
  };

  useEffect(() => {
    if (!delOpen || !date) return;
    let cancelled = false;
    (async () => {
      const { start, end } = range();
      let q = supabase
        .from("score_entries")
        .select("id", { count: "exact", head: true })
        .gte("created_at", start)
        .lt("created_at", end);
      if (classId) {
        const ids = await studentIdsFor(classId);
        if (ids.length === 0) return !cancelled && setCount(0);
        q = q.in("student_id", ids);
      }
      const { count: c } = await q;
      if (!cancelled) setCount(c ?? 0);
    })();
    return () => {
      cancelled = true;
    };
  }, [delOpen, date, classId]);

  const doDelete = async () => {
    if (!count) return;
    setBusy(true);
    const { start, end } = range();
    let q = supabase.from("score_entries").delete().gte("created_at", start).lt("created_at", end);
    if (classId) {
      const ids = await studentIdsFor(classId);
      q = q.in("student_id", ids);
    }
    const { error } = await q;
    setBusy(false);
    if (error) return toast.error(safeMsg(error));
    toast.success(`Deleted ${count} entr${count === 1 ? "y" : "ies"}. Recalculate affected students.`);
    setDelOpen(false);
    void load();
    onChanged?.();
  };

  return (
    <Card className="mt-8 p-5">
      <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
        <h2 className="font-semibold text-lg flex items-center gap-2">
          <History className="h-5 w-5 text-primary" /> Recent entries
        </h2>
        <Button size="sm" variant="outline" onClick={() => setDelOpen(true)}>
          <Trash2 className="h-4 w-4 mr-1.5" /> Delete entries by date
        </Button>
      </div>
      {loading ? (
        <div className="text-sm text-muted-foreground">Loading…</div>
      ) : items.length === 0 ? (
        <div className="text-sm text-muted-foreground">No entries yet.</div>
      ) : (
        <ul className="divide-y">
          {items.map((e) => (
            <li key={e.id} className="py-2 flex items-center justify-between gap-3 text-sm flex-wrap">
              <div className="min-w-0">
                <span className="font-medium">{e.student}</span>
                <span className="text-muted-foreground"> · {e.className}</span>
                <span className="text-muted-foreground">
                  {" "}· {CAT_LABEL[e.category] ?? e.category}
                  {e.subject ? ` (${e.subject})` : ""}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="tabular-nums font-medium">
                  {e.score}/{e.total_possible}
                </span>
                <span className="text-xs text-muted-foreground">
                  {new Date(e.created_at).toLocaleString(undefined, {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={delOpen} onOpenChange={setDelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete entries by date</DialogTitle>
            <DialogDescription>
              Removes every Classwork, Class Test and Homework entry added on the chosen day. Exam scores are not affected.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-muted-foreground">Date added</label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Class</label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="mt-1 w-full h-9 rounded-md border border-input bg-card px-2 text-sm"
              >
                <option value="">All classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="text-sm">
              {count === null ? "Counting…" : `${count} entr${count === 1 ? "y" : "ies"} will be deleted.`}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDelOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={doDelete} disabled={busy || !count}>
              {busy ? "Deleting…" : "Delete entries"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
