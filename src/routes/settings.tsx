import { createFileRoute } from "@tanstack/react-router";
import { Protected } from "@/components/Protected";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { toast } from "sonner";
import { safeMsg } from "@/lib/safe-error";
import { DEFAULT_SETTINGS, type Settings as GradingSettings } from "@/lib/grading";
import { AlertCircle, RotateCcw, Sun, Moon, UserCog, ArrowLeftRight, Mail, Save, User } from "lucide-react";
import { TermsSection } from "@/components/TermsSection";
import { isPassingScore } from "@/lib/analytics";
import { validDuration } from "@/lib/lesson-planner/model";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [{ title: 'Grading Settings | MarkBook' }, { name: "description", content: 'Manage your grading weights, display settings and academic terms.' }, { property: "og:title", content: 'Grading Settings | MarkBook' }, { property: "og:description", content: 'Manage your grading weights, display settings and academic terms.' }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => (
    <Protected>
      <SettingsPage />
    </Protected>
  ),
});

type Role = "class_teacher" | "subject_teacher";

const ROLE_LABEL: Record<Role, string> = {
  class_teacher: "Class Teacher",
  subject_teacher: "Subject Teacher",
};

const ROLE_DESC: Record<Role, string> = {
  class_teacher:
    "Oversee multiple subjects within each class. Add subjects, record marks per subject, and print summaries that include subject names.",
  subject_teacher:
    "Focus on a single stream of marks per student. No subject tabs — record one set of marks per student per class.",
};

function SettingsPage() {
  const { user, profile, setProfile } = useAuth();
  const { mode, setMode } = useTheme();
  const [s, setS] = useState<GradingSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmSwitch, setConfirmSwitch] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [subjectName, setSubjectName] = useState(profile?.subject_name ?? "");
  const [profileBusy, setProfileBusy] = useState(false);
  const [passingScore, setPassingScore] = useState("");
  const [lessonDuration, setLessonDuration] = useState(60);
  const [lessonReferences, setLessonReferences] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [plannerBusy, setPlannerBusy] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name);
      setSubjectName(profile.subject_name ?? "");
    }
  }, [profile]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("settings")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setLessonDuration(data.default_lesson_duration);
          setLessonReferences(data.default_references ?? "");
          setSchoolName(data.school_name ?? "");
          setPassingScore(data.minimum_passing_score?.toString() ?? "");
          setS({
            classwork_weight: Number(data.classwork_weight),
            classtest_weight: Number(data.classtest_weight),
            homework_weight: Number(data.homework_weight),
            ca_percentage: Number(data.ca_percentage),
            exam_percentage: Number(data.exam_percentage),
          });
        }
        setLoading(false);
      });
  }, [user]);

  const caSum = s.classwork_weight + s.classtest_weight + s.homework_weight;
  const splitSum = s.ca_percentage + s.exam_percentage;
  const caInvalid = caSum !== 100;
  const splitInvalid = splitSum !== 100;
  const passingInvalid = !isPassingScore(passingScore);
  const invalid = caInvalid || splitInvalid || passingInvalid;

  const update = (k: keyof GradingSettings) => (v: string) => {
    const n = parseFloat(v);
    setS((prev) => ({ ...prev, [k]: isFinite(n) ? n : 0 }));
  };

  const reset = () => {
    setS(DEFAULT_SETTINGS);
    setPassingScore("");
  };

  const save = async () => {
    if (invalid || !user) return;
    setBusy(true);
    const { data: existing } = await supabase
      .from("settings")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();
    const payload = {
      ...s,
      minimum_passing_score: passingScore === "" ? null : Number(passingScore),
      user_id: user.id,
      updated_at: new Date().toISOString(),
    };
    if (existing) {
      const { error } = await supabase.from("settings").update(payload).eq("id", existing.id);
      if (error) {
        toast.error(safeMsg(error));
        setBusy(false);
        return;
      }
    } else {
      const { error } = await supabase.from("settings").insert(payload);
      if (error) {
        toast.error(safeMsg(error));
        setBusy(false);
        return;
      }
    }
    toast.success("Grading scheme saved", {
      description: "All future calculations will use these weights. Existing results aren't auto-updated.",
    });
    setBusy(false);
  };

  const currentRole: Role = (profile?.role as Role) ?? "class_teacher";
  const otherRole: Role = currentRole === "class_teacher" ? "subject_teacher" : "class_teacher";

  const performSwitch = async () => {
    if (!profile || !user) return;
    setSwitching(true);
    const { error } = await supabase
      .from("profiles")
      .update({ role: otherRole, updated_at: new Date().toISOString() })
      .eq("user_id", user.id);
    setSwitching(false);
    setConfirmSwitch(false);
    if (error) {
      toast.error(safeMsg(error));
      return;
    }
    setProfile({ ...profile, role: otherRole });
    toast.success(`You are now signed in as a ${ROLE_LABEL[otherRole]}.`);
  };

  const saveProfile = async () => {
    if (!profile || !user) return;
    const trimmedFullName = fullName.trim();
    if (!trimmedFullName) {
      toast.error("Full name is required");
      return;
    }
    setProfileBusy(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: trimmedFullName,
        subject_name: subjectName.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", user.id);
    setProfileBusy(false);
    if (error) {
      toast.error(safeMsg(error));
      return;
    }
    setProfile({
      ...profile,
      full_name: trimmedFullName,
      subject_name: subjectName.trim() || null,
    });
    toast.success("Profile saved");
  };

  if (loading) return <div className="text-muted-foreground">Loading…</div>;

  return (
    <>
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-muted-foreground mt-1">
          Manage your role, display preferences, and grading scheme.
        </p>
      </div>

      {/* Profile section */}
      <Card className="mt-8 p-6">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-md bg-primary-soft text-primary flex items-center justify-center flex-shrink-0">
            <User className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="font-semibold text-lg">Profile</h2>
            <p className="text-sm text-muted-foreground mt-1">
              View your email and update your name and subject preferences.
            </p>

            <div className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <Label className="text-sm">Email address</Label>
                <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span className="text-foreground">{user?.email ?? "—"}</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-sm" htmlFor="full-name">Full name</Label>
                <Input
                  id="full-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  maxLength={100}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-sm" htmlFor="subject-name">Subject name</Label>
                <Input
                  id="subject-name"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  placeholder={profile?.role === "subject_teacher" ? "e.g. Mathematics" : "Optional — shown on your dashboard"}
                  maxLength={100}
                />
                <p className="text-xs text-muted-foreground">
                  This appears on your dashboard and printed summaries.
                </p>
              </div>

              <Button onClick={saveProfile} disabled={profileBusy || !fullName.trim()}>
                <Save className="h-4 w-4 mr-1.5" />
                {profileBusy ? "Saving…" : "Save profile"}
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Role section */}
      <Card className="mt-6 p-6">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-md bg-primary-soft text-primary flex items-center justify-center flex-shrink-0">
            <UserCog className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="font-semibold text-lg">Role</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Switch between Class Teacher and Subject Teacher at any time. Your classes,
              students, and marks are never affected — only the dashboard view changes.
            </p>

            <div className="mt-5 grid sm:grid-cols-[1fr_auto] gap-4 items-center">
              <div className="rounded-lg border bg-muted/40 p-4">
                <div className="text-xs uppercase tracking-wider text-muted-foreground">
                  Current role
                </div>
                <div className="mt-1 text-base font-semibold">{ROLE_LABEL[currentRole]}</div>
                <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                  {ROLE_DESC[currentRole]}
                </p>
              </div>
              <Button
                onClick={() => setConfirmSwitch(true)}
                variant="outline"
                disabled={switching}
                className="whitespace-nowrap"
              >
                <ArrowLeftRight className="h-4 w-4 mr-1.5" />
                Switch to {ROLE_LABEL[otherRole]}
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Display section */}
      <Card className="mt-6 p-6">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-md bg-primary-soft text-primary flex items-center justify-center flex-shrink-0">
            {mode === "dark" ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="font-semibold text-lg">Display</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Choose between light and dark mode. Your preference is saved across devices.
            </p>

            <div className="mt-5 flex items-center justify-between rounded-lg border bg-muted/40 p-4">
              <div>
                <div className="text-base font-medium">Dark mode</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {mode === "dark"
                    ? "Dark mode is on. Easier on the eyes in low light."
                    : "Light mode is on. The classic MarkBook look."}
                </div>
              </div>
              <Switch
                checked={mode === "dark"}
                onCheckedChange={(v) => setMode(v ? "dark" : "light")}
                aria-label="Toggle dark mode"
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Terms section */}
      <TermsSection />
      <section className="mt-8 space-y-4 border-y py-6">
        <h2 className="text-xl font-bold">Lesson Planner</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Label className="space-y-2">School name<Input value={schoolName} onChange={e => setSchoolName(e.target.value)} /></Label>
          <Label className="space-y-2">Default lesson duration (minutes)<Input aria-label="Default lesson duration" type="number" min={11} max={1440} value={lessonDuration} onChange={e => setLessonDuration(Number(e.target.value))} /></Label>
          <Label className="space-y-2">Default references<Input value={lessonReferences} onChange={e => setLessonReferences(e.target.value)} /></Label>
        </div>
        {!validDuration(lessonDuration) && <p className="text-sm text-destructive">Enter a lesson duration from 11 to 1440 minutes.</p>}
        <Button variant="outline" disabled={plannerBusy || !validDuration(lessonDuration)} onClick={async () => {
          if(!user) return;
          setPlannerBusy(true);
          const { data: row } = await supabase.from("settings").select("id").eq("user_id", user.id).maybeSingle();
          const payload = { user_id: user.id, default_lesson_duration: lessonDuration, default_references: lessonReferences.trim() || null, school_name: schoolName.trim() || null };
          const { error } = await (row ? supabase.from("settings").update(payload).eq("id", row.id) : supabase.from("settings").insert(payload));
          setPlannerBusy(false);
          if(error) toast.error("Planner settings couldn’t be saved. Please try again.");
          else toast.success("Planner settings saved");
        }}>{plannerBusy ? "Saving…" : "Save planner settings"}</Button>
      </section>
      <div className="mt-8">
        <h2 className="text-xl font-bold">Grading scheme</h2>
        <p className="text-muted-foreground text-sm mt-1">
          These weights apply to all future calculations.
        </p>
      </div>

      <div className="mt-4 grid lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h3 className="font-semibold text-lg">Continuous Assessment weights</h3>
          <p className="text-sm text-muted-foreground mt-1">Must sum to 100.</p>
          <div className="mt-5 space-y-4">
            <Field label="Classwork weight" value={s.classwork_weight} onChange={update("classwork_weight")} />
            <Field label="Class Tests weight" value={s.classtest_weight} onChange={update("classtest_weight")} />
            <Field label="Homework weight" value={s.homework_weight} onChange={update("homework_weight")} />
          </div>
          <div className={"mt-4 flex items-center gap-2 text-sm " + (caInvalid ? "text-destructive" : "text-success")}>
            {caInvalid && <AlertCircle className="h-4 w-4" />}
            <span>Sum: {caSum} / 100</span>
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="font-semibold text-lg">Final grade split</h3>
          <p className="text-sm text-muted-foreground mt-1">Must sum to 100%.</p>
          <div className="mt-5 space-y-4">
            <Field label="CA percentage (%)" value={s.ca_percentage} onChange={update("ca_percentage")} />
            <Field label="Exam percentage (%)" value={s.exam_percentage} onChange={update("exam_percentage")} />
            <div className="space-y-1.5">
              <Label htmlFor="passing-score">Minimum passing score (%)</Label>
              <Input id="passing-score" type="number" min={0} max={100} step="any"
                placeholder="Optional" value={passingScore} aria-invalid={passingInvalid}
                onChange={(e) => setPassingScore(e.target.value)} />
              {passingInvalid && <p className="text-sm text-destructive">Enter a score from 0 to 100.</p>}
            </div>
          </div>
          <div className={"mt-4 flex items-center gap-2 text-sm " + (splitInvalid ? "text-destructive" : "text-success")}>
            {splitInvalid && <AlertCircle className="h-4 w-4" />}
            <span>Sum: {splitSum} / 100</span>
          </div>
        </Card>

        <Card className="p-6 lg:col-span-2 bg-primary-soft border-primary/20">
          <h3 className="font-semibold">Live preview</h3>
          <p className="text-sm text-muted-foreground mt-1">How the formula reads with your current values.</p>
          <div className="mt-4 text-sm space-y-2 leading-relaxed">
            <p>
              For each category, MarkBook identifies your student's best scoring entry based on percentage performance and converts it to the category weight. This rewards consistent effort and ensures the strongest performance is always reflected in the final grade.
            </p>
            <div>
              CA = (Best Classwork × {s.classwork_weight}) + (Best Class Test × {s.classtest_weight}) + (Best Homework × {s.homework_weight}) → out of 100
            </div>
            <div>Final = CA × {s.ca_percentage}% + Exam × {s.exam_percentage}%</div>
          </div>
        </Card>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Button onClick={save} disabled={invalid || busy}>
          {busy ? "Saving…" : "Save grading scheme"}
        </Button>
        <Button variant="outline" onClick={reset}>
          <RotateCcw className="h-4 w-4 mr-1.5" /> Reset to default
        </Button>
      </div>

      <ConfirmDialog
        open={confirmSwitch}
        onOpenChange={setConfirmSwitch}
        title={`Switch to ${ROLE_LABEL[otherRole]}?`}
        description={`You are about to switch to ${ROLE_LABEL[otherRole]}. All your classes, students, and marks will remain exactly as they are. Only your dashboard view and available features will change. Do you want to continue?`}
        confirmText={switching ? "Switching…" : "Confirm"}
        destructive={false}
        onConfirm={performSwitch}
      />
    </>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm">{label}</Label>
      <Input
        type="number"
        min={0}
        max={100}
        step="1"
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
