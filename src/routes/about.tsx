import { createFileRoute } from "@tanstack/react-router";
import { Protected } from "@/components/Protected";
import { Card } from "@/components/ui/card";
import { Logo } from "@/components/Logo";
import bernieAmponsah from "@/assets/bernie-amponsah.jpg";
import {
  GraduationCap,
  Users,
  ClipboardList,
  FileText,
  Calculator,
  Trash2,
} from "lucide-react";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { property: "og:title", content: 'About MarkBook' },
      { property: "og:description", content: 'Learn about MarkBook and its teacher gradebook.' },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "About MarkBook — Every mark, perfectly recorded." },
      {
        name: "description",
        content:
          "MarkBook helps teachers track classwork, homework, tests and exams with weighted final grades.",
      },
    ],
  }),
  component: () => (
    <Protected>
      <AboutPage />
    </Protected>
  ),
});

const FEATURES = [
  { icon: GraduationCap, title: "Create and manage classes", body: "Spin up a class in seconds and rename it any time." },
  { icon: Users, title: "Add and search students", body: "Add one by one or paste a full list. Search instantly." },
  { icon: ClipboardList, title: "Record classwork, homework & tests", body: "Multiple entries per category with their own totals." },
  { icon: FileText, title: "Track exam scores separately", body: "A single exam score out of 100 per student." },
  { icon: Calculator, title: "Auto-calculate weighted averages", body: "Final grade computed using your custom scheme." },
  { icon: Trash2, title: "Delete anything, anytime", body: "Classes, students, subjects, individual marks. You're in control." },
];

function AboutPage() {
  return (
    <>
      {/* Hero */}
      <div className="text-center py-10">
        <div className="flex justify-center">
          <Logo size={80} />
        </div>
        <h1 className="mt-5 text-4xl sm:text-5xl font-bold">MarkBook</h1>
        <p className="mt-3 text-lg text-muted-foreground">Every mark, perfectly recorded.</p>
        <p className="mt-6 max-w-2xl mx-auto text-muted-foreground">
          MarkBook is a smart grade management tool built for classroom teachers. Track every kind of
          assessment — classwork, homework, tests and exams — and let MarkBook do the weighted
          arithmetic so you can focus on teaching.
        </p>
      </div>

      {/* Features grid */}
      <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {FEATURES.map((f) => (
          <Card key={f.title} className="p-5">
            <div className="h-10 w-10 rounded-lg bg-primary-soft text-primary flex items-center justify-center">
              <f.icon className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-semibold">{f.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{f.body}</p>
          </Card>
        ))}
      </div>

      {/* Grading breakdown */}
      <Card className="mt-8 p-6">
        <h2 className="text-xl font-bold">Default grading formula</h2>
        <p className="text-sm text-muted-foreground mt-1">
          You can change any of these weights from the Settings page.
        </p>
        <div className="mt-5 grid sm:grid-cols-3 gap-3">
          <FormulaRow label="Classwork" value="40" hint="of CA" />
          <FormulaRow label="Class Tests" value="40" hint="of CA" />
          <FormulaRow label="Homework" value="20" hint="of CA" />
        </div>
        <div className="mt-5 grid sm:grid-cols-2 gap-3">
          <FormulaRow label="CA total" value="30%" hint="of final" />
          <FormulaRow label="Exam" value="70%" hint="of final" />
        </div>
        <div className="mt-5 p-4 rounded-lg bg-primary-soft text-sm">
          <strong>Final Grade</strong> = (CA × 30%) + (Exam × 70%) — out of 100
        </div>
      </Card>

      {/* Built by */}
      <Card className="mt-8 p-6 flex flex-col sm:flex-row gap-5 items-start">
        <img
          src={bernieAmponsah}
          alt="Bernie Amponsah, builder of MarkBook"
          className="h-24 w-24 rounded-full object-cover flex-shrink-0 border-2 border-primary-soft"
        />
        <div>
          <h3 className="font-semibold text-lg">Built by Bernie Amponsah</h3>
          <p className="text-sm text-muted-foreground">Computing Teacher</p>
          <p className="mt-3 text-sm italic text-foreground/80">
            "I built MarkBook because grading should be the easy part of teaching."
          </p>
        </div>
      </Card>

      <footer className="mt-10 pb-6 text-center text-sm text-muted-foreground">
        <div className="flex items-center justify-center gap-2">
          <Logo size={20} />
          <span className="font-semibold">MarkBook</span>
        </div>
        
      </footer>
    </>
  );
}

function FormulaRow({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-lg border p-4 bg-card">
      <div className="text-xs text-muted-foreground uppercase tracking-wider">{label}</div>
      <div className="mt-1 text-2xl font-bold">{value}</div>
      <div className="text-xs text-muted-foreground mt-0.5">{hint}</div>
    </div>
  );
}
