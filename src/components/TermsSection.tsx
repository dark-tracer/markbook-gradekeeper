import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { toast } from "sonner";
import { safeMsg } from "@/lib/safe-error";
import { CalendarDays, Plus, Trash2, Pencil, Check, X as XIcon } from "lucide-react";

type Term = {
  id: string;
  term_name: string;
  academic_year: string;
  is_active: boolean;
  created_at: string;
};

export function TermsSection() {
  const { user } = useAuth();
  const [terms, setTerms] = useState<Term[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [newYear, setNewYear] = useState("");
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editYear, setEditYear] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<Term | null>(null);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("academic_terms")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (error) toast.error(safeMsg(error));
    setTerms((data as Term[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const notifyChange = () => window.dispatchEvent(new Event("markbook:term-changed"));

  const create = async () => {
    if (!user) return;
    const name = newName.trim();
    const year = newYear.trim();
    if (!name || !year) return toast.error("Enter a term name and academic year");
    setCreating(true);
    const { error } = await supabase.from("academic_terms").insert({
      user_id: user.id,
      term_name: name,
      academic_year: year,
      is_active: terms.length === 0, // first term auto-active
    });
    setCreating(false);
    if (error) return toast.error(safeMsg(error));
    toast.success("Term created");
    setNewName("");
    setNewYear("");
    notifyChange();
    void load();
  };

  const setActive = async (t: Term) => {
    if (!user || t.is_active) return;
    // Deactivate current active first to satisfy unique partial index
    const current = terms.find((x) => x.is_active);
    if (current) {
      const { error: e1 } = await supabase
        .from("academic_terms")
        .update({ is_active: false })
        .eq("id", current.id);
      if (e1) return toast.error(e1.message);
    }
    const { error } = await supabase
      .from("academic_terms")
      .update({ is_active: true })
      .eq("id", t.id);
    if (error) return toast.error(safeMsg(error));
    toast.success(`${t.term_name}, ${t.academic_year} is now active`);
    notifyChange();
    void load();
  };

  const startEdit = (t: Term) => {
    setEditingId(t.id);
    setEditName(t.term_name);
    setEditYear(t.academic_year);
  };

  const saveEdit = async () => {
    if (!editingId) return;
    const name = editName.trim();
    const year = editYear.trim();
    if (!name || !year) return toast.error("Both fields are required");
    const { error } = await supabase
      .from("academic_terms")
      .update({ term_name: name, academic_year: year })
      .eq("id", editingId);
    if (error) return toast.error(safeMsg(error));
    toast.success("Term updated");
    setEditingId(null);
    notifyChange();
    void load();
  };

  const remove = async () => {
    if (!confirmDelete) return;
    const { error } = await supabase
      .from("academic_terms")
      .delete()
      .eq("id", confirmDelete.id);
    if (error) {
      toast.error(safeMsg(error));
      return;
    }
    toast.success("Term deleted");
    setConfirmDelete(null);
    notifyChange();
    void load();
  };

  return (
    <Card className="mt-6 p-6">
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-md bg-primary-soft text-primary flex items-center justify-center flex-shrink-0">
          <CalendarDays className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="font-semibold text-lg">Academic terms</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Manage the terms you teach in. Only one term can be active at a time. The active
            term appears in the sidebar and on every printed report.
          </p>

          {/* Create */}
          <div className="mt-5 grid sm:grid-cols-[1fr_1fr_auto] gap-2 items-end rounded-lg border bg-muted/40 p-4">
            <div>
              <Label className="text-xs">Term name</Label>
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Term 1"
                maxLength={40}
              />
            </div>
            <div>
              <Label className="text-xs">Academic year</Label>
              <Input
                value={newYear}
                onChange={(e) => setNewYear(e.target.value)}
                placeholder="2025 to 2026"
                maxLength={40}
              />
            </div>
            <Button onClick={create} disabled={creating}>
              <Plus className="h-4 w-4 mr-1.5" />
              {creating ? "Adding…" : "Add term"}
            </Button>
          </div>

          {/* List */}
          <div className="mt-5 space-y-2">
            {loading ? (
              <div className="text-sm text-muted-foreground">Loading terms…</div>
            ) : terms.length === 0 ? (
              <div className="text-sm text-muted-foreground border rounded-md p-4 text-center">
                No terms yet. Create your first term above.
              </div>
            ) : (
              terms.map((t) => {
                const isEditing = editingId === t.id;
                return (
                  <div
                    key={t.id}
                    className="flex items-center gap-3 rounded-md border bg-card px-3 py-2"
                  >
                    {isEditing ? (
                      <>
                        <Input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="h-8 max-w-[160px]"
                        />
                        <Input
                          value={editYear}
                          onChange={(e) => setEditYear(e.target.value)}
                          className="h-8 max-w-[180px]"
                        />
                        <div className="flex-1" />
                        <Button size="sm" variant="ghost" onClick={saveEdit}>
                          <Check className="h-4 w-4" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                          <XIcon className="h-4 w-4" />
                        </Button>
                      </>
                    ) : (
                      <>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium truncate">
                            {t.term_name}, {t.academic_year}
                          </div>
                        </div>
                        <span
                          className={
                            "text-[11px] font-medium rounded-full px-2 py-0.5 border " +
                            (t.is_active
                              ? "bg-success/15 text-success border-success/30"
                              : "bg-muted text-muted-foreground border-border")
                          }
                        >
                          {t.is_active ? "Active" : "Inactive"}
                        </span>
                        {!t.is_active && (
                          <Button size="sm" variant="outline" onClick={() => setActive(t)}>
                            Set active
                          </Button>
                        )}
                        <button
                          onClick={() => startEdit(t)}
                          className="rounded p-1.5 hover:bg-muted text-muted-foreground"
                          aria-label="Rename term"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setConfirmDelete(t)}
                          className="rounded p-1.5 hover:bg-destructive/10 text-destructive"
                          aria-label="Delete term"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(o) => !o && setConfirmDelete(null)}
        title={`Delete ${confirmDelete?.term_name ?? "term"}?`}
        description="This only removes the term record. Your classes, students, and marks remain unchanged. Classes linked to this term will show 'Term: Not Set'."
        confirmText="Delete term"
        onConfirm={remove}
      />
    </Card>
  );
}
