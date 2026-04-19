import { createFileRoute } from "@tanstack/react-router";
import { Protected } from "@/components/Protected";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { DEFAULT_SETTINGS, type Settings as GradingSettings } from "@/lib/grading";
import { AlertCircle, RotateCcw } from "lucide-react";

export const Route = createFileRoute("/settings")({
  component: () => (
    <Protected>
      <SettingsPage />
    </Protected>
  ),
});

function SettingsPage() {
  const { user } = useAuth();
  const [s, setS] = useState<GradingSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("settings")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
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
  const invalid = caInvalid || splitInvalid;

  const update = (k: keyof GradingSettings) => (v: string) => {
    const n = parseFloat(v);
    setS((prev) => ({ ...prev, [k]: isFinite(n) ? n : 0 }));
  };

  const reset = () => setS(DEFAULT_SETTINGS);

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
      user_id: user.id,
      updated_at: new Date().toISOString(),
    };
    if (existing) {
      const { error } = await supabase.from("settings").update(payload).eq("id", existing.id);
      if (error) {
        toast.error(error.message);
        setBusy(false);
        return;
      }
    } else {
      const { error } = await supabase.from("settings").insert(payload);
      if (error) {
        toast.error(error.message);
        setBusy(false);
        return;
      }
    }
    toast.success("Grading scheme saved", {
      description: "All future calculations will use these weights. Existing results aren't auto-updated.",
    });
    setBusy(false);
  };

  if (loading) return <div className="text-muted-foreground">Loading…</div>;

  return (
    <>
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-muted-foreground mt-1">Adjust your grading scheme. These weights apply to all future calculations.</p>
      </div>

      <div className="mt-8 grid lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h2 className="font-semibold text-lg">Continuous Assessment weights</h2>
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
          <h2 className="font-semibold text-lg">Final grade split</h2>
          <p className="text-sm text-muted-foreground mt-1">Must sum to 100%.</p>
          <div className="mt-5 space-y-4">
            <Field label="CA percentage (%)" value={s.ca_percentage} onChange={update("ca_percentage")} />
            <Field label="Exam percentage (%)" value={s.exam_percentage} onChange={update("exam_percentage")} />
          </div>
          <div className={"mt-4 flex items-center gap-2 text-sm " + (splitInvalid ? "text-destructive" : "text-success")}>
            {splitInvalid && <AlertCircle className="h-4 w-4" />}
            <span>Sum: {splitSum} / 100</span>
          </div>
        </Card>

        <Card className="p-6 lg:col-span-2 bg-primary-soft border-primary/20">
          <h3 className="font-semibold">Live preview</h3>
          <p className="text-sm text-muted-foreground mt-1">How the formula reads with your current values.</p>
          <div className="mt-4 text-sm space-y-1.5">
            <div>
              CA = (Classwork × {s.classwork_weight}) + (Class Tests × {s.classtest_weight}) + (Homework × {s.homework_weight}) → out of 100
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
