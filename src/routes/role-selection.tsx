import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/Logo";
import { Sonner } from "@/components/Sonner";
import { toast } from "sonner";
import { GraduationCap, BookOpen, Check } from "lucide-react";
import { safeMsg } from "@/lib/safe-error";

// Wait until Supabase confirms an authenticated session whose user.id we can
// safely reference as a foreign key. Falls back to a short wait if the session
// is already there but the auth row is still propagating.
async function waitForConfirmedUserId(timeoutMs = 4000): Promise<string | null> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user?.id;
    if (uid) return uid;
    await new Promise((r) => setTimeout(r, 150));
  }
  return null;
}

export const Route = createFileRoute("/role-selection")({
  head: () => ({ meta: [{ title: 'Teaching Setup | MarkBook' }, { name: "description", content: 'Choose your teaching role and set up your MarkBook gradebook.' }, { property: "og:title", content: 'Teaching Setup | MarkBook' }, { property: "og:description", content: 'Choose your teaching role and set up your MarkBook gradebook.' }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: RoleSelectionPage,
});

type Role = "class_teacher" | "subject_teacher";

function RoleSelectionPage() {
  const { user, profile, loading, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState<Role | null>(null);
  const [subjectName, setSubjectName] = useState("");
  const [busy, setBusy] = useState(false);

  if (loading) return null;
  if (!user) return <Navigate to="/login" />;
  if (profile) return <Navigate to="/dashboard" />;

  const fullName = (user.user_metadata?.full_name as string) || user.email?.split("@")[0] || "Teacher";

  const submit = async () => {
    if (!role) {
      toast.error("Please select a role");
      return;
    }
    if (role === "subject_teacher" && !subjectName.trim()) {
      toast.error("Please enter your subject");
      return;
    }
    setBusy(true);
    try {
      // Make sure Supabase has a confirmed session before we touch profiles —
      // otherwise the FK to auth.users can fail right after signup / OAuth.
      const confirmedId = await waitForConfirmedUserId();
      if (!confirmedId) {
        toast.error("Your session isn't ready yet. Please try again in a moment.");
        setBusy(false);
        return;
      }

      const tryUpsertProfile = async () => {
        return await supabase.from("profiles").upsert(
          {
            user_id: confirmedId,
            full_name: fullName,
            role,
            subject_name: role === "subject_teacher" ? subjectName.trim() : null,
          },
          { onConflict: "user_id" },
        );
      };

      let { error } = await tryUpsertProfile();
      // If the FK constraint still trips (auth row not yet propagated), wait
      // 500ms and retry once.
      if (error && (error.code === "23503" || /foreign key/i.test(error.message ?? ""))) {
        await new Promise((r) => setTimeout(r, 500));
        ({ error } = await tryUpsertProfile());
      }
      if (error) throw error;

      // Create default settings row only if one doesn't already exist.
      const { data: existingSettings } = await supabase
        .from("settings")
        .select("id")
        .eq("user_id", confirmedId)
        .maybeSingle();
      if (!existingSettings) {
        await supabase.from("settings").insert({ user_id: confirmedId });
      }

      await refreshProfile();
      toast.success("All set! Welcome to MarkBook.");
      navigate({ to: "/dashboard" });
    } catch (e: any) {
      toast.error(safeMsg(e, "Could not save role. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="px-6 py-5 flex items-center gap-2">
        <Logo size={32} />
        <span className="font-bold text-lg">MarkBook</span>
      </header>

      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="max-w-3xl w-full">
          <div className="text-center mb-10">
            <h1 className="text-3xl sm:text-4xl font-bold">Welcome, {fullName.split(" ")[0]}</h1>
            <p className="mt-3 text-muted-foreground">Tell us how you'll use MarkBook. You can't change this later.</p>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <RoleCard
              selected={role === "class_teacher"}
              onClick={() => setRole("class_teacher")}
              icon={<GraduationCap className="h-7 w-7" />}
              title="Class Teacher"
              description="Oversee all subjects and generate reports for your class."
            />
            <RoleCard
              selected={role === "subject_teacher"}
              onClick={() => setRole("subject_teacher")}
              icon={<BookOpen className="h-7 w-7" />}
              title="Subject Teacher"
              description="Record and manage marks for your assigned subject."
            />
          </div>

          {role === "subject_teacher" && (
            <div className="mt-6 max-w-md mx-auto bg-card border rounded-lg p-5">
              <Label htmlFor="subj">Which subject do you teach?</Label>
              <Input
                id="subj"
                className="mt-2"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="e.g. Mathematics"
                maxLength={60}
              />
            </div>
          )}

          <div className="mt-8 flex justify-center">
            <Button size="lg" onClick={submit} disabled={busy || !role} className="px-8">
              {busy ? "Saving…" : "Continue"}
            </Button>
          </div>
        </div>
      </div>
      <Sonner />
    </div>
  );
}

function RoleCard({
  selected,
  onClick,
  icon,
  title,
  description,
}: {
  selected: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <button
      onClick={onClick}
      className={
        "relative text-left p-6 rounded-xl border-2 transition bg-card hover:shadow-md " +
        (selected
          ? "border-primary ring-4 ring-primary/15 shadow-md"
          : "border-border hover:border-primary/50")
      }
    >
      {selected && (
        <span className="absolute top-4 right-4 h-6 w-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
          <Check className="h-4 w-4" />
        </span>
      )}
      <div className="h-12 w-12 rounded-lg bg-primary-soft text-primary flex items-center justify-center">
        {icon}
      </div>
      <h3 className="mt-4 text-lg font-semibold">{title}</h3>
      <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
    </button>
  );
}
