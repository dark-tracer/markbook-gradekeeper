import { createFileRoute } from "@tanstack/react-router";
import { Protected } from "@/components/Protected";
import { Card } from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  GraduationCap,
  Users,
  ClipboardList,
  FileText,
  Calculator,
  Printer,
  Settings as SettingsIcon,
  UserCog,
  Moon,
  HelpCircle,
  Sparkles,
} from "lucide-react";

export const Route = createFileRoute("/help")({
  head: () => ({
    meta: [
      { property: "og:title", content: 'Help and Guide | MarkBook' },
      { property: "og:description", content: 'Find guidance for recording marks and printing MarkBook reports.' },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Help & Guide — MarkBook" },
      {
        name: "description",
        content:
          "Step-by-step instructions for using MarkBook: classes, students, marks, grading, printing, and more.",
      },
    ],
  }),
  component: () => (
    <Protected>
      <HelpPage />
    </Protected>
  ),
});

type Step = string;
type Section = {
  id: string;
  icon: React.ElementType;
  title: string;
  intro: string;
  steps: Step[];
  tip?: string;
};

const SECTIONS: Section[] = [
  {
    id: "create-class",
    icon: GraduationCap,
    title: "Create and manage classes",
    intro: "Classes are the top-level container for your students and their marks.",
    steps: [
      "Go to the Classes page from the sidebar.",
      "Click the 'New Class' button at the top right.",
      "Type the class name (e.g. 'JSS 2 Bravo') and press Enter or click Create.",
      "Click any class card to open it.",
      "To rename a class, click the class name inside the class view and edit it inline.",
      "To delete a class, open it and use the Delete option — this removes all its students and marks too.",
    ],
    tip: "Class names are private to your account. Other teachers can't see your classes.",
  },
  {
    id: "add-students",
    icon: Users,
    title: "Add and manage students",
    intro: "Add students one-by-one or paste an entire roster at once.",
    steps: [
      "Open a class from the Classes page.",
      "Click 'Add Student' to add a single student by name.",
      "To bulk-add, click 'Add Many' (or paste list) and paste names — one student per line.",
      "Use the search box at the top of the student list to filter by name instantly.",
      "Click any student's name to open their detailed mark sheet.",
      "To remove a student, open their row's menu and choose Delete. This also clears all of their marks.",
    ],
    tip: "Student names can be edited inline — just click the name to update it.",
  },
  {
    id: "subjects",
    icon: ClipboardList,
    title: "Manage subjects (Class Teachers only)",
    intro:
      "Class Teachers track marks across multiple subjects per student. Subject Teachers don't see this — all their marks are recorded under one stream.",
    steps: [
      "Open a class as a Class Teacher.",
      "You'll see a row of subject tabs at the top of the class view.",
      "Click '+ Add Subject' to create a new subject (e.g. Mathematics, English).",
      "Click a subject tab to switch — all marks shown will be for that subject.",
      "Double-click a subject tab name to rename it.",
      "Use the delete icon on a subject tab to remove it (this clears all marks under that subject).",
    ],
    tip: "Switching to Subject Teacher mode hides subject tabs but never deletes the subjects you created.",
  },
  {
    id: "record-marks",
    icon: FileText,
    title: "Record marks for classwork, homework and tests",
    intro:
      "Each category supports multiple entries with their own totals. MarkBook averages them automatically.",
    steps: [
      "Open a student's mark sheet by clicking their name.",
      "Find the category you want: Classwork, Homework, or Class Tests.",
      "Click 'Add Mark' inside that category.",
      "Enter the score and the total possible (e.g. 8 out of 10).",
      "Click Save. The entry appears in the list and the category total updates immediately.",
      "Click any existing entry to edit the score or total.",
      "Click the trash icon on an entry to delete just that one mark.",
    ],
    tip: "You can record as many entries per category as you like — MarkBook converts them to a single weighted score.",
  },
  {
    id: "exam-score",
    icon: Calculator,
    title: "Enter exam scores and view final grades",
    intro: "Each student gets one exam score out of 100 per subject (or overall, for Subject Teachers).",
    steps: [
      "Open the student's mark sheet.",
      "Scroll to the Exam section.",
      "Enter a single score out of 100.",
      "The Final Grade card at the top updates instantly using your weighting rules.",
      "Default formula: (CA × 30%) + (Exam × 70%) — change weights in Settings.",
    ],
    tip: "If a student hasn't taken the exam yet, leave it blank — only their CA portion will count toward the displayed grade.",
  },
  {
    id: "print",
    icon: Printer,
    title: "Print a class or student summary",
    intro: "Generate clean, printable reports formatted for A4 paper.",
    steps: [
      "For a whole class: open the class and click 'Print Class Summary' at the top. A new printable view opens.",
      "For one student: open the student's mark sheet and click 'View Summary' (or 'Print Summary'). This opens a printable single-student page.",
      "On the print preview page, click your browser's Print button (Ctrl/Cmd + P).",
      "In the print dialog, choose 'Save as PDF' to keep a digital copy, or send to your printer.",
      "Sidebars, buttons and the app header are automatically hidden on the printed page.",
    ],
    tip: "Printing always uses a white background and black text, even if you have dark mode enabled in the app.",
  },
  {
    id: "settings",
    icon: SettingsIcon,
    title: "Adjust grading weights",
    intro: "MarkBook ships with a default weighting scheme but you can fully customise it.",
    steps: [
      "Click Settings in the sidebar.",
      "Adjust the Classwork, Class Tests and Homework weights inside CA. They should add up to 100.",
      "Adjust the CA percentage and Exam percentage of the Final Grade. They should add up to 100.",
      "Click Save Changes — all existing students' final grades recalculate automatically.",
    ],
    tip: "If you're not sure, leave the defaults: CW 40 / CT 40 / HW 20 inside CA, then CA 30% + Exam 70% for the final grade.",
  },
  {
    id: "switch-role",
    icon: UserCog,
    title: "Switch between Class Teacher and Subject Teacher",
    intro:
      "You can switch roles any time without losing any data. The role only changes which features you see.",
    steps: [
      "Open Settings from the sidebar.",
      "Find the Role section near the top.",
      "Click the 'Switch to …' button.",
      "Confirm the change in the dialog. Nothing is deleted.",
      "Your sidebar badge and dashboard view update immediately.",
    ],
    tip: "Class Teachers see subject tabs and per-subject reports. Subject Teachers track one stream of marks per student.",
  },
  {
    id: "dark-mode",
    icon: Moon,
    title: "Switch between light and dark mode",
    intro: "Pick the theme that's most comfortable for you. Your choice syncs across all your devices.",
    steps: [
      "Click the sun/moon icon at the top right of the screen for a quick toggle.",
      "Or go to Settings and use the Display toggle for the same effect.",
      "On your first login MarkBook follows your device's system preference automatically.",
      "Once you make a manual choice, that choice is saved to your profile.",
    ],
    tip: "Printed reports always use a white background — you don't have to switch back to light mode before printing.",
  },
];

function HelpPage() {
  return (
    <>
      {/* Hero */}
      <div className="text-center py-8">
        <div className="flex justify-center">
          <div className="h-16 w-16 rounded-2xl bg-primary-soft text-primary flex items-center justify-center">
            <HelpCircle className="h-8 w-8" />
          </div>
        </div>
        <h1 className="mt-5 text-4xl sm:text-5xl font-bold">Help & Guide</h1>
        <p className="mt-3 text-lg text-muted-foreground">
          Step-by-step instructions for everything you can do in MarkBook.
        </p>
      </div>

      {/* Quick links */}
      <Card className="p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground/80">
          <Sparkles className="h-4 w-4 text-primary" />
          Quick jump
        </div>
        <div className="mt-3 grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {SECTIONS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="flex items-center gap-2 rounded-md border border-border bg-card hover:bg-muted/60 transition px-3 py-2 text-sm"
            >
              <s.icon className="h-4 w-4 text-primary" />
              <span className="truncate">{s.title}</span>
            </a>
          ))}
        </div>
      </Card>

      {/* Sections */}
      <div className="mt-6 space-y-4">
        {SECTIONS.map((s) => (
          <Card key={s.id} id={s.id} className="p-6 scroll-mt-20">
            <div className="flex items-start gap-4">
              <div className="h-11 w-11 rounded-lg bg-primary-soft text-primary flex items-center justify-center flex-shrink-0">
                <s.icon className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h2 className="text-xl font-bold">{s.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{s.intro}</p>
              </div>
            </div>

            <ol className="mt-5 space-y-2.5">
              {s.steps.map((step, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span className="flex-shrink-0 h-6 w-6 rounded-full bg-primary text-primary-foreground text-xs font-semibold flex items-center justify-center">
                    {i + 1}
                  </span>
                  <span className="pt-0.5 text-foreground/90">{step}</span>
                </li>
              ))}
            </ol>

            {s.tip && (
              <div className="mt-4 p-3 rounded-md bg-primary-soft text-sm text-foreground/85">
                <strong className="text-primary">Tip:</strong> {s.tip}
              </div>
            )}
          </Card>
        ))}
      </div>

      {/* FAQ */}
      <Card className="mt-8 p-6">
        <h2 className="text-xl font-bold">Frequently asked questions</h2>
        <Accordion type="single" collapsible className="mt-4">
          <AccordionItem value="q1">
            <AccordionTrigger>Will switching roles delete my data?</AccordionTrigger>
            <AccordionContent>
              No. Switching between Class Teacher and Subject Teacher only changes which features you see.
              All classes, students, subjects, marks and exam scores remain exactly as they are.
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="q2">
            <AccordionTrigger>Can other teachers see my classes?</AccordionTrigger>
            <AccordionContent>
              No. Every account is fully private. Only you can see and edit the classes, students and marks
              you create.
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="q3">
            <AccordionTrigger>What happens if I delete a student or a class?</AccordionTrigger>
            <AccordionContent>
              Deleting a student removes all their marks permanently. Deleting a class removes the class,
              its students, subjects and all marks. There is no undo, so be sure before confirming.
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="q4">
            <AccordionTrigger>How is the final grade calculated?</AccordionTrigger>
            <AccordionContent>
              Each category (Classwork, Class Tests, Homework) is converted to a percentage and combined
              into a single CA score using your weights. Then the final grade is
              <code className="px-1">(CA × CA%) + (Exam × Exam%)</code>. Defaults are 40/40/20 inside CA,
              then 30% CA + 70% Exam.
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="q5">
            <AccordionTrigger>Will the printed report look right in black and white?</AccordionTrigger>
            <AccordionContent>
              Yes. Printable pages always force a white background and black text, and the table is sized to
              fit standard A4 paper. Headers repeat on each page if the list runs long.
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="q6">
            <AccordionTrigger>How do I sign out?</AccordionTrigger>
            <AccordionContent>
              Open the sidebar and click 'Sign out' at the bottom. On mobile, open the menu first using the
              icon in the top-left corner.
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </Card>

      <div className="mt-10 pb-6 text-center text-sm text-muted-foreground">
        Still stuck? Re-read the section above or ask a colleague — most workflows take under a minute once
        you've done them once.
      </div>
    </>
  );
}
