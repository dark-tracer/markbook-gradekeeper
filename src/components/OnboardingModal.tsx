import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { X } from "lucide-react";

const SLIDES = [
  {
    title: "Welcome to MarkBook",
    body: "Your smart grade management tool. Let us show you around in 60 seconds.",
    showLogo: true,
  },
  {
    title: "Create your classes",
    body: "Start by creating a class and adding your students. Add them one by one or paste a full list.",
  },
  {
    title: "Record marks easily",
    body: "Enter scores for Classwork, Class Tests, Homework and Exams. Add as many entries as you need. Scores are saved until you're ready to calculate.",
  },
  {
    title: "How grades are calculated",
    body: "Default formula:",
    formula: true,
  },
  {
    title: "You're all set",
    body: "Create your first class and start recording marks.",
    cta: "Go to Dashboard",
  },
];

export function OnboardingModal() {
  const { user } = useAuth();
  const [show, setShow] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("onboarding_completed")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!cancelled && !data) setShow(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const close = async () => {
    setShow(false);
    if (user) {
      await supabase
        .from("onboarding_completed")
        .insert({ user_id: user.id })
        .then(() => {});
    }
  };

  if (!show) return null;
  const slide = SLIDES[step];
  const last = step === SLIDES.length - 1;

  return (
    <div className="fixed inset-0 z-50 bg-sidebar/95 backdrop-blur-sm flex flex-col items-center justify-center p-6 no-print animate-in fade-in duration-300">
      <button
        onClick={close}
        className="absolute top-5 right-5 text-sidebar-muted hover:text-white text-sm flex items-center gap-1"
      >
        Skip <X className="h-4 w-4" />
      </button>

      <div className="max-w-xl w-full text-center text-white">
        {slide.showLogo && (
          <div className="flex justify-center mb-6">
            <Logo size={72} />
          </div>
        )}
        <h2 className="text-3xl sm:text-4xl font-bold">{slide.title}</h2>
        <p className="mt-4 text-sidebar-muted text-lg">{slide.body}</p>

        {slide.formula && (
          <div className="mt-6 bg-white/10 rounded-xl p-6 text-left text-sm">
            <div className="grid sm:grid-cols-3 gap-3">
              <FormulaItem label="Classwork" value="40" />
              <FormulaItem label="Class Tests" value="40" />
              <FormulaItem label="Homework" value="20" />
            </div>
            <div className="mt-4 text-sidebar-muted text-center">
              <div>= CA out of 100 → converted to <span className="text-white font-semibold">30%</span></div>
              <div>Exam out of 100 → converted to <span className="text-white font-semibold">70%</span></div>
              <div className="mt-3 text-white font-semibold text-base">
                Final Grade = CA + Exam
              </div>
            </div>
          </div>
        )}

        <div className="mt-10 flex justify-center gap-3">
          {step > 0 && (
            <Button variant="ghost" className="text-white hover:bg-white/10" onClick={() => setStep(step - 1)}>
              Back
            </Button>
          )}
          {!last ? (
            <Button onClick={() => setStep(step + 1)} size="lg" className="px-8">
              Next
            </Button>
          ) : (
            <Button onClick={close} size="lg" className="px-8">
              {slide.cta}
            </Button>
          )}
        </div>

        {/* Progress */}
        <div className="mt-10 flex justify-center gap-2">
          {SLIDES.map((_, i) => (
            <span
              key={i}
              className={
                "h-1.5 rounded-full transition-all " +
                (i === step ? "w-8 bg-white" : "w-1.5 bg-white/30")
              }
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function FormulaItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white/10 rounded-lg p-4 text-center">
      <div className="text-sidebar-muted text-xs uppercase tracking-wider">{label}</div>
      <div className="text-2xl font-bold text-white mt-1">{value}</div>
    </div>
  );
}
