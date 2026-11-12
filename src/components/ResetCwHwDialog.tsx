import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  classId: string;
  className: string;
  studentIds: string[];
  subjectId: string | null;
  subjectName: string | null;
  onDone: () => void;
};

type Counts = { classwork: number; homework: number; students: number };

export function resetToastMessage(cw: boolean, hw: boolean, className: string, n: number) {
  const label = cw && hw ? "Classwork and Homework" : cw ? "Classwork" : "Homework";
  return `${label} reset for ${className}. ${n} entr${n === 1 ? "y" : "ies"} deleted.`;
}

export function ResetCwHwDialog({ open, onOpenChange, classId, className, studentIds, subjectId, subjectName, onDone }: Props) {
  const [cw, setCw] = useState(true);
  const [hw, setHw] = useState(true);
  const [confirm, setConfirm] = useState("");
  const [counts, setCounts] = useState<Counts | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCw(true);
    setHw(true);
    setConfirm("");
    setCounts(null);
  }, [open]);

  useEffect(() => {
    if (!open || studentIds.length === 0) return;
    let cancelled = false;
    const cats: ("classwork" | "homework")[] = [];
    if (cw) cats.push("classwork");
    if (hw) cats.push("homework");
    const countFor = (cat: "classwork" | "homework") => {
      let q = supabase.from("score_entries").select("id", { count: "exact", head: true }).in("student_id", studentIds).eq("category", cat);
      q = subjectId ? q.eq("subject_id", subjectId) : q.is("subject_id", null);
      return q;
    };
    void (async () => {
      const [a, b] = await Promise.all([countFor("classwork"), countFor("homework")]);
      // students affected: count students having at least one entry in ticked categories
      let affected = 0;
      if (cats.length > 0) {
        const checks = await Promise.all(
          studentIds.map((sid) => {
            let q = supabase.from("score_entries").select("id", { count: "exact", head: true }).eq("student_id", sid).in("category", cats);
            q = subjectId ? q.eq("subject_id", subjectId) : q.is("subject_id", null);
            return q;
          }),
        );
        affected = checks.filter((c) => (c.count ?? 0) > 0).length;
      }
      if (!cancelled) setCounts({ classwork: a.count ?? 0, homework: b.count ?? 0, students: affected });
    })();
    return () => { cancelled = true; };
  }, [open, cw, hw, studentIds, subjectId]);

  const noneTicked = !cw && !hw;
  const totalToDelete = (cw ? counts?.classwork ?? 0 : 0) + (hw ? counts?.homework ?? 0 : 0);
  const canConfirm = !noneTicked && counts != null && totalToDelete > 0 && confirm === "RESET" && !busy;

  const run = async () => {
    setBusy(true);
    const cats = [cw && "classwork", hw && "homework"].filter(Boolean) as string[];
    const { data, error } = await supabase.rpc("reset_classwork_homework", {
      _class_id: classId,
      _subject_id: subjectId as string,
      _categories: cats,
    });
    setBusy(false);
    if (error) {
      toast.error("Reset failed. No entries were deleted. Please try again.");
      return;
    }
    toast.success(resetToastMessage(cw, hw, className, Number(data ?? 0)));
    onOpenChange(false);
    onDone();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            Reset Classwork and Homework{subjectName ? ` · ${subjectName}` : ""}
          </DialogTitle>
          {subjectName && (
            <DialogDescription>
              This will only affect {subjectName}. Other subjects are not affected.
            </DialogDescription>
          )}
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-col gap-3">
            <Label className="flex items-center gap-2 font-normal">
              <Checkbox checked={cw} onCheckedChange={(v) => setCw(!!v)} /> Classwork
            </Label>
            <Label className="flex items-center gap-2 font-normal">
              <Checkbox checked={hw} onCheckedChange={(v) => setHw(!!v)} /> Homework
            </Label>
            {noneTicked && <p className="text-sm text-destructive">Select at least one category to reset.</p>}
          </div>

          <div className="rounded-md border bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
            Class Tests and Exam scores are not affected by this action. Student names, subjects, and all other data remain untouched.
          </div>

          {!noneTicked && (
            <div className="rounded-md border px-3 py-2 text-sm space-y-1">
              {counts == null ? (
                <span className="text-muted-foreground">Counting entries…</span>
              ) : (
                <>
                  {cw && counts.classwork === 0 && <p>No classwork entries found. Nothing to reset.</p>}
                  {hw && counts.homework === 0 && <p>No homework entries found. Nothing to reset.</p>}
                  {totalToDelete > 0 && (
                    <p className="font-medium">
                      This will delete{" "}
                      {[cw && `${counts.classwork} classwork entries`, hw && `${counts.homework} homework entries`]
                        .filter(Boolean)
                        .join(" and ")}{" "}
                      across {counts.students} student{counts.students === 1 ? "" : "s"}.
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            Warning. This will permanently delete the selected entries for every student in this class. This action cannot be undone.
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reset-confirm">Type RESET to confirm.</Label>
            <Input id="reset-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
          </div>
        </div>

        <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
          <Button variant="destructive" onClick={() => void run()} disabled={!canConfirm}>
            {busy && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
            Confirm Reset
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
