import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Protected } from "@/components/Protected";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { groupedActivity } from "@/lib/activityOverview";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { InlineEdit } from "@/components/InlineEdit";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { FullMarksDialog } from "@/components/FullMarksDialog";
import { ClassTestTools } from '@/components/ClassTestTools';
import { BatchScoreDialog } from '@/components/BatchScoreDialog';
import { ResetCwHwDialog } from "@/components/ResetCwHwDialog";
import { toast } from "sonner";
import { safeMsg } from "@/lib/safe-error";
import {
  Plus,
  Search,
  Trash2,
  ArrowLeft,
  Pencil,
  X,
  FileText,
  Calculator,
  Printer,
  RefreshCw,
  Download,
  Upload,
  BookOpen,
  ClipboardList,
  Award,
  Check,
} from "lucide-react";
import * as XLSX from "xlsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { MarksDialog } from "@/components/MarksDialog";
import { serializeMidtermCsv, parseMidtermCsv } from "@/lib/midtermCsv";
import {
  calculateResult,
  bestEntry,
  missingCategoryMessage,
  DEFAULT_SETTINGS,
  gradeColorClass,
  type Settings as GradingSettings,
  type ScoreEntry,
} from "@/lib/grading";
import {
  emptyActivity,
  studentStatus,
  countCellClass,
  type StudentActivity,
  type StudentStatus,
} from "@/lib/activity";
import { ActivitySummaryPanel } from "@/components/ActivitySummaryPanel";
import { MoveStudentDialog, useMoveAvailability } from "@/components/MoveStudentDialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ArrowRight, MoreHorizontal } from "lucide-react";

export const Route = createFileRoute("/class/$classId")({
  validateSearch: (search: Record<string, unknown>): { subject?: string; student?: string } => ({
    ...(typeof search["subject"] === "string" ? { subject: search["subject"] } : {}),
    ...(typeof search["student"] === "string" ? { student: search["student"] } : {}),
  }),
  head: () => ({ meta: [{ title: 'Class Marks | MarkBook' }, { name: 'description', content: 'Record student marks and download individual class test scores with MarkBook.' }, { property: 'og:title', content: 'Class Marks | MarkBook' }, { property: 'og:description', content: 'Manage student marks and individual class tests.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: () => (
    <Protected>
      <ClassDetailPage />
    </Protected>
  ),
});

type Klass = { id: string; name: string; marks_locked: boolean };
type Subject = { id: string; subject_name: string };
type Student = { id: string; name: string };
type Result = { student_id: string; subject_id: string | null; final_grade: number };
type ResultFull = {
  student_id: string;
  subject_id: string | null;
  final_grade: number | null;
  best_classwork_entry_id: string | null;
  best_classtest_entry_id: string | null;
  best_homework_entry_id: string | null;
  is_outdated: boolean;
};
type FullEntry = ScoreEntry & { id: string; student_id?: string; subject_id?: string | null };

type Sort = "az" | "za" | "high" | "low";

const SORT_LABELS: Record<Sort, string> = {
  az: "A → Z",
  za: "Z → A",
  high: "Grade ↓",
  low: "Grade ↑",
};

function ClassDetailPage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const { classId } = Route.useParams();

  const [klass, setKlass] = useState<Klass | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [activeSubject, setActiveSubject] = useState<string | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [resultsFull, setResultsFull] = useState<ResultFull[]>([]);
  const [entriesByStudent, setEntriesByStudent] = useState<Record<string, FullEntry[]>>({});
  const [skippedInfo, setSkippedInfo] = useState<{ calculated: number; skipped: { name: string; reason: string }[] } | null>(null);
  const [settings, setSettings] = useState<GradingSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>("az");

  // Dialogs
  const [addStudentOpen, setAddStudentOpen] = useState(false);
  const [addStudentText, setAddStudentText] = useState("");
  const [addSubjectOpen, setAddSubjectOpen] = useState(false);
  const [newSubject, setNewSubject] = useState("");
  const [confirmDeleteStudent, setConfirmDeleteStudent] = useState<Student | null>(null);
  const [confirmDeleteSubject, setConfirmDeleteSubject] = useState<Subject | null>(null);
  const [marksFor, setMarksFor] = useState<Student | null>(null);
  const [moveFor, setMoveFor] = useState<Student | null>(null);
  const moveReason = useMoveAvailability(classId, klass?.name ?? "this class", klass?.marks_locked ?? false);
  const linkSearch = Route.useSearch();
  const [linkedOpened, setLinkedOpened] = useState(false);
  useEffect(() => {
    if (linkedOpened || !linkSearch.student) return;
    const s = students.find((x) => x.id === linkSearch.student);
    if (s) { setMarksFor(s); setLinkedOpened(true); }
  }, [students, linkSearch.student, linkedOpened]);
  const [confirmCalcAll, setConfirmCalcAll] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [resetCwHwOpen, setResetCwHwOpen] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importPreview, setImportPreview] = useState<string[] | null>(null);
  const [activity, setActivity] = useState<Record<string, StudentActivity>>({});
  const [statusFilter, setStatusFilter] = useState<"all" | "behind" | "not_started">("all");
  const [fullMarksCat, setFullMarksCat] = useState<"classwork" | "class_test" | "homework" | null>(null);
  const [batchMode, setBatchMode] = useState<'bulk' | 'exercise' | null>(null);

  const isClassTeacher = profile?.role === "class_teacher";

  const loadAll = async () => {
    setLoading(true);
    const [{ data: c }, { data: subs }, { data: studs }, { data: res }, { data: sett }] = await Promise.all([
      supabase.from("classes").select("id,name,marks_locked").eq("id", classId).maybeSingle(),
      supabase.from("class_subjects").select("id,subject_name").eq("class_id", classId).order("created_at"),
      supabase.from("students").select("id,name").eq("class_id", classId).order("name"),
      supabase
        .from("calculated_results")
        .select("student_id,subject_id,final_grade")
        .in("student_id", []), // placeholder, refetch below
      supabase.from("settings").select("*").eq("user_id", user!.id).maybeSingle(),
    ]);
    setKlass(c as Klass | null);
    setSubjects(subs ?? []);
    setStudents(studs ?? []);
    if (sett) {
      setSettings({
        classwork_weight: Number(sett.classwork_weight),
        classtest_weight: Number(sett.classtest_weight),
        homework_weight: Number(sett.homework_weight),
        ca_percentage: Number(sett.ca_percentage),
        exam_percentage: Number(sett.exam_percentage),
      });
    }
    // Load results properly
    if ((studs ?? []).length > 0) {
      const ids = (studs as Student[]).map((s) => s.id);
      const { data: realRes } = await supabase
        .from("calculated_results")
        .select("student_id,subject_id,final_grade,best_classwork_entry_id,best_classtest_entry_id,best_homework_entry_id,is_outdated")
        .in("student_id", ids);
      const full = (realRes as ResultFull[]) ?? [];
      setResultsFull(full);
      setResults(full.map((r) => ({ student_id: r.student_id, subject_id: r.subject_id, final_grade: Number(r.final_grade ?? 0) })));
    } else {
      setResultsFull([]);
      setResults([]);
    }

    if (isClassTeacher) {
      if ((subs ?? []).length > 0 && !activeSubject) {
        const wanted = linkSearch.subject && subs!.find((s) => s.id === linkSearch.subject);
        setActiveSubject(wanted ? wanted.id : subs![0].id);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, user?.id]);

  // ---- Activity counts ----
  const isClassTeacherRole = profile?.role === "class_teacher";
  const subjectScopeForActivity = isClassTeacherRole ? activeSubject : null;

  const loadActivity = async () => {
    if (students.length === 0) {
      setActivity({});
      return;
    }
    const ids = students.map((s) => s.id);
    let scoresQ = supabase
      .from("score_entries")
      .select("id, student_id, category, score, total_possible, subject_id")
      .in("student_id", ids);
    let examQ = supabase
      .from("exam_scores")
      .select("student_id")
      .in("student_id", ids);
    if (isClassTeacherRole) {
      if (subjectScopeForActivity) {
        scoresQ = scoresQ.eq("subject_id", subjectScopeForActivity);
        examQ = examQ.eq("subject_id", subjectScopeForActivity);
      }
      // else: aggregate across all subjects
    } else {
      scoresQ = scoresQ.is("subject_id", null);
      examQ = examQ.is("subject_id", null);
    }
    const [{ data: scores }, { data: exams }] = await Promise.all([scoresQ, examQ]);
    const map: Record<string, StudentActivity> = {};
    ids.forEach((id) => (map[id] = emptyActivity()));
    const entriesMap: Record<string, FullEntry[]> = {};
    ids.forEach((id) => (entriesMap[id] = []));
    (scores ?? []).forEach((s: any) => {
      const a = map[s.student_id];
      if (!a) return;
      if (s.category === "homework") a.homework++;
      else if (s.category === "classwork") a.classwork++;
      else if (s.category === "class_test") a.class_test++;
      const arr = entriesMap[s.student_id];
      if (arr) arr.push({ id: s.id, student_id: s.student_id, subject_id: s.subject_id ?? null, category: s.category, score: Number(s.score), total_possible: Number(s.total_possible) });
    });
    (exams ?? []).forEach((e: any) => {
      const a = map[e.student_id];
      if (a) a.examDone = true;
    });
    setActivity(map);
    setEntriesByStudent(entriesMap);
  };

  useEffect(() => {
    void loadActivity();
    if (students.length === 0) return;
    const channel = supabase
      .channel(`class-activity-${classId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "score_entries" },
        () => void loadActivity(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "exam_scores" },
        () => void loadActivity(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [students, activeSubject, isClassTeacherRole]);

  // ---- CLASS rename ----
  const renameClass = async (name: string) => {
    const { error } = await supabase.from("classes").update({ name }).eq("id", classId);
    if (error) {
      toast.error(safeMsg(error));
      throw error;
    }
    toast.success("Class renamed");
    setKlass((k) => (k ? { ...k, name } : k));
  };

  // ---- SUBJECTS ----
  const addSubject = async () => {
    const name = newSubject.trim();
    if (!name) return toast.error("Enter a subject name");
    const { data, error } = await supabase
      .from("class_subjects")
      .insert({ class_id: classId, subject_name: name })
      .select("id,subject_name")
      .single();
    if (error) return toast.error(safeMsg(error));
    toast.success("Subject added");
    setSubjects((s) => [...s, data]);
    setActiveSubject(data.id);
    setNewSubject("");
    setAddSubjectOpen(false);
  };
  const renameSubject = async (id: string, subject_name: string) => {
    const { error } = await supabase.from("class_subjects").update({ subject_name }).eq("id", id);
    if (error) {
      toast.error(safeMsg(error));
      throw error;
    }
    toast.success("Subject renamed");
    setSubjects((s) => s.map((x) => (x.id === id ? { ...x, subject_name } : x)));
  };
  const deleteSubject = async () => {
    if (!confirmDeleteSubject) return;
    const { error } = await supabase
      .from("class_subjects")
      .delete()
      .eq("id", confirmDeleteSubject.id);
    if (error) return toast.error(safeMsg(error));
    toast.success("Subject deleted");
    const remaining = subjects.filter((s) => s.id !== confirmDeleteSubject.id);
    setSubjects(remaining);
    if (activeSubject === confirmDeleteSubject.id)
      setActiveSubject(remaining[0]?.id ?? null);
    setConfirmDeleteSubject(null);
    void loadAll();
  };

  // ---- STUDENTS ----
  const addStudents = async () => {
    const lines = addStudentText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return toast.error("Enter at least one name");
    const tooLong = lines.find((l) => l.length > 60);
    if (tooLong) return toast.error("Each name must be 60 characters or fewer");
    const { error } = await supabase
      .from("students")
      .insert(lines.map((name) => ({ class_id: classId, name })));
    if (error) return toast.error(safeMsg(error));
    toast.success(`${lines.length} student${lines.length === 1 ? "" : "s"} added`);
    setAddStudentOpen(false);
    setAddStudentText("");
    void loadAll();
  };
  const renameStudent = async (id: string, name: string) => {
    const { error } = await supabase.from("students").update({ name }).eq("id", id);
    if (error) {
      toast.error(safeMsg(error));
      throw error;
    }
    toast.success("Student renamed");
    setStudents((s) => s.map((x) => (x.id === id ? { ...x, name } : x)));
  };
  const deleteStudent = async () => {
    if (!confirmDeleteStudent) return;
    const { error } = await supabase.from("students").delete().eq("id", confirmDeleteStudent.id);
    if (error) return toast.error(safeMsg(error));
    toast.success("Student removed");
    setConfirmDeleteStudent(null);
    void loadAll();
  };

  // ---- EXPORT / IMPORT (student names only — no grades) ----
  const exportStudents = () => {
    const className = klass?.name ?? "class";
    const rows = [
      ["Student Name"],
      ...students.map((s) => [s.name]),
    ];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = [{ wch: 40 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Students");
    const safe = className.replace(/[^\w\-]+/g, "_");
    XLSX.writeFile(wb, `${safe}_students.xlsx`);
    toast.success(`Exported ${students.length} student${students.length === 1 ? "" : "s"}`);
  };

  const handleImportFile = async (file: File) => {
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      if (!ws) {
        toast.error("Spreadsheet has no sheets");
        return;
      }
      const rows = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, blankrows: false });
      // Skip header row if it looks like a header (case-insensitive "name")
      const startIdx =
        rows.length > 0 &&
        rows[0]?.[0] &&
        String(rows[0][0]).trim().toLowerCase().includes("name") &&
        !/\d/.test(String(rows[0][0]))
          ? 1
          : 0;
      const names = rows
        .slice(startIdx)
        .map((r) => (r?.[0] != null ? String(r[0]).trim() : ""))
        .filter(Boolean);
      const tooLong = names.find((n) => n.length > 60);
      if (tooLong) {
        toast.error("Each name must be 60 characters or fewer");
        return;
      }
      if (names.length === 0) {
        toast.error("No student names found in the first column");
        return;
      }
      setImportPreview(names);
    } catch (e: any) {
      toast.error(e?.message ?? "Could not read the file");
    }
  };

  const confirmImport = async () => {
    if (!importPreview) return;
    setImporting(true);
    const { error } = await supabase
      .from("students")
      .insert(importPreview.map((name) => ({ class_id: classId, name })));
    setImporting(false);
    if (error) {
      toast.error(safeMsg(error));
      return;
    }
    toast.success(`${importPreview.length} student${importPreview.length === 1 ? "" : "s"} imported`);
    setImportPreview(null);
    void loadAll();
  };

  // ---- MIDTERM EXPORT / IMPORT ----
  const midtermSubjectId: string | null = isClassTeacher ? activeSubject : null;
  const canMidterm = !isClassTeacher || !!activeSubject;

  const exportMidterm = async () => {
    if (students.length === 0) {
      toast.error("No students in this class");
      return;
    }
    const ids = students.map((s) => s.id);
    let q = supabase
      .from("midterm_scores")
      .select("student_id, section_a, section_b")
      .in("student_id", ids);
    q = midtermSubjectId ? q.eq("subject_id", midtermSubjectId) : q.is("subject_id", null);
    const [{ data: scores, error }, { data: term }] = await Promise.all([
      q,
      supabase
        .from("academic_terms")
        .select("term_name, academic_year")
        .eq("user_id", user!.id)
        .eq("is_active", true)
        .maybeSingle(),
    ]);
    if (error) return toast.error(safeMsg(error));
    const map = new Map<string, { a: number; b: number }>();
    ((scores ?? []) as any[]).forEach((r) =>
      map.set(r.student_id, { a: Number(r.section_a), b: Number(r.section_b) }),
    );
    const subjName =
      isClassTeacher && activeSubject
        ? subjects.find((s) => s.id === activeSubject)?.subject_name ?? ""
        : "";
    const csv = serializeMidtermCsv(
      {
        academicYear: term?.academic_year ?? "",
        term: term?.term_name ?? "",
        examCategory: `MID-TERM ${term?.term_name ?? ""}`.trim(),
        className: klass?.name ?? "",
        subject: subjName,
      },
      students.map((s) => {
        const m = map.get(s.id);
        return {
          studentId: s.id,
          studentName: s.name,
          sectionA: m ? m.a : null,
          sectionB: m ? m.b : null,
        };
      }),
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safe = (s: string) => s.toLowerCase().replace(/[^\w]+/g, "_").replace(/^_|_$/g, "");
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    a.href = url;
    a.download = `midterm_${safe(klass?.name ?? "class")}${subjName ? "_" + safe(subjName) : ""}_${stamp}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success("Midterm CSV exported");
  };

  // ---- CA & EXAM TOTALS EXPORT ----
  const exportCaExam = async () => {
    if (students.length === 0) {
      toast.error("No students in this class");
      return;
    }
    const subjectId: string | null = isClassTeacher ? activeSubject : null;
    if (isClassTeacher && !subjectId) {
      toast.error("Select a subject first");
      return;
    }
    const ids = students.map((s) => s.id);

    let cq = supabase
      .from("calculated_results")
      .select("student_id, ca_total")
      .in("student_id", ids);
    cq = subjectId ? cq.eq("subject_id", subjectId) : cq.is("subject_id", null);

    let eq2 = supabase
      .from("exam_scores")
      .select("student_id, score")
      .in("student_id", ids);
    eq2 = subjectId ? eq2.eq("subject_id", subjectId) : eq2.is("subject_id", null);

    const [{ data: caRows, error: caErr }, { data: examRows, error: exErr }, { data: term }] =
      await Promise.all([
        cq,
        eq2,
        supabase
          .from("academic_terms")
          .select("term_name, academic_year")
          .eq("user_id", user!.id)
          .eq("is_active", true)
          .maybeSingle(),
      ]);
    if (caErr) return toast.error(safeMsg(caErr));
    if (exErr) return toast.error(safeMsg(exErr));

    const caMap = new Map<string, number>();
    ((caRows ?? []) as any[]).forEach((r) => caMap.set(r.student_id, Number(r.ca_total)));
    const examMap = new Map<string, number>();
    ((examRows ?? []) as any[]).forEach((r) => examMap.set(r.student_id, Number(r.score)));

    const subjName =
      isClassTeacher && activeSubject
        ? subjects.find((s) => s.id === activeSubject)?.subject_name ?? ""
        : "";

    const esc = (v: string) => {
      const s = String(v ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines: string[] = [];
    lines.push(
      "academic_year_id,academic_year,term,exam_category,class_id,class_name,division,subject_id,subject_name,branch_scope_id,branch_scope_name,max_class_mark,max_exam_mark",
    );
    lines.push(
      [
        "",
        esc(term?.academic_year ?? ""),
        esc(term?.term_name ?? ""),
        esc("END OF TERM EXAMS"),
        esc(klass?.id ?? ""),
        esc(klass?.name ?? ""),
        "",
        esc(subjectId ?? ""),
        esc(subjName),
        "",
        "",
        "100",
        "100",
      ].join(","),
    );
    lines.push("");
    lines.push(
      "student_id,admission_number,roll_no,student_name,branch_id,branch_name,class_score_raw_100,exam_score_raw_100,attendance_status",
    );
    students.forEach((s, i) => {
      const ca = caMap.has(s.id) ? Math.round(caMap.get(s.id)!) : "";
      const ex = examMap.has(s.id) ? Math.round(examMap.get(s.id)!) : "";
      lines.push(
        [
          esc(s.id),
          "",
          `G${i + 1}`,
          esc(s.name),
          "",
          "",
          ca,
          ex,
          "Present(P)",
        ].join(","),
      );
    });

    const csv = lines.join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safe = (s: string) => s.toLowerCase().replace(/[^\w]+/g, "_").replace(/^_|_$/g, "");
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    a.href = url;
    a.download = `ca_exam_${safe(klass?.name ?? "class")}${subjName ? "_" + safe(subjName) : ""}_${stamp}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success("CA & Exam CSV exported");
  };

  const importMidtermFile = async (file: File) => {
    if (!canMidterm) {
      toast.error("Select a subject first");
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseMidtermCsv(text);
      if (parsed.rows.length === 0) {
        toast.error("No midterm rows found in the file");
        return;
      }
      const validIds = new Set(students.map((s) => s.id));
      const upserts: any[] = [];
      let skipped = 0;
      for (const r of parsed.rows) {
        if (!validIds.has(r.studentId)) {
          skipped++;
          continue;
        }
        const a = r.sectionA;
        const b = r.sectionB;
        // Skip rows with no scores at all
        if (a === null && b === null) continue;
        if (a !== null && (a < 0 || a > 40)) {
          toast.error(`Section A out of range (0-40) for ${r.studentName || r.studentId}`);
          return;
        }
        if (b !== null && (b < 0 || b > 60)) {
          toast.error(`Section B out of range (0-60) for ${r.studentName || r.studentId}`);
          return;
        }
        upserts.push({
          student_id: r.studentId,
          subject_id: midtermSubjectId,
          section_a: a ?? 0,
          section_b: b ?? 0,
        });
      }
      if (upserts.length === 0) {
        toast.error("No matching students with scores to import");
        return;
      }
      // Upsert one-by-one (no unique constraint covers both null and non-null cleanly)
      let ok = 0;
      for (const row of upserts) {
        // Find existing
        let existQ = supabase
          .from("midterm_scores")
          .select("id")
          .eq("student_id", row.student_id);
        existQ = row.subject_id
          ? existQ.eq("subject_id", row.subject_id)
          : existQ.is("subject_id", null);
        const { data: existing } = await existQ.maybeSingle();
        if (existing?.id) {
          const { error } = await supabase
            .from("midterm_scores")
            .update({ section_a: row.section_a, section_b: row.section_b })
            .eq("id", existing.id);
          if (!error) ok++;
        } else {
          const { error } = await supabase.from("midterm_scores").insert(row);
          if (!error) ok++;
        }
      }
      toast.success(
        `Imported ${ok} midterm record${ok === 1 ? "" : "s"}` +
          (skipped ? ` · ${skipped} skipped (unknown student id)` : ""),
      );
    } catch (e: any) {
      toast.error(e?.message ?? "Could not read the file");
    }
  };


  // ---- BATCH operations (apply to current subject scope) ----
  const calculateAll = async () => {
    if (students.length === 0) {
      toast.error("No students in this class");
      setConfirmCalcAll(false);
      return;
    }
    setCalculating(true);
    try {
      const ids = students.map((s) => s.id);

      // Fetch all entries + exam scores for current scope in one go
      let scoresQ = supabase
        .from("score_entries")
        .select("student_id,category,score,total_possible")
        .in("student_id", ids);
      let examQ = supabase
        .from("exam_scores")
        .select("student_id,score")
        .in("student_id", ids);
      let calcQ = supabase
        .from("calculated_results")
        .select("id,student_id")
        .in("student_id", ids);

      if (subjectScope) {
        scoresQ = scoresQ.eq("subject_id", subjectScope);
        examQ = examQ.eq("subject_id", subjectScope);
        calcQ = calcQ.eq("subject_id", subjectScope);
      } else {
        scoresQ = scoresQ.is("subject_id", null);
        examQ = examQ.is("subject_id", null);
        calcQ = calcQ.is("subject_id", null);
      }

      const [{ data: scores }, { data: exams }, { data: existing }] = await Promise.all([
        scoresQ,
        examQ,
        calcQ,
      ]);

      const byStudent = new Map<string, { category: "classwork" | "class_test" | "homework"; score: number; total_possible: number }[]>();
      ((scores ?? []) as any[]).forEach((s) => {
        const arr = byStudent.get(s.student_id) ?? [];
        arr.push({ category: s.category, score: Number(s.score), total_possible: Number(s.total_possible) });
        byStudent.set(s.student_id, arr);
      });
      const examMap = new Map<string, number>();
      ((exams ?? []) as any[]).forEach((e) => examMap.set(e.student_id, Number(e.score)));
      const existingMap = new Map<string, string>();
      ((existing ?? []) as any[]).forEach((r) => existingMap.set(r.student_id, r.id));

      const inserts: any[] = [];
      const updates: { id: string; payload: any }[] = [];
      const skipped: { name: string; reason: string }[] = [];
      const nameMap = new Map(students.map((s) => [s.id, s.name]));
      for (const sid of ids) {
        const entries = byStudent.get(sid) ?? [];
        const exam = examMap.has(sid) ? examMap.get(sid)! : null;
        const r = calculateResult(entries, exam, settings);
        if (r.status === "missing") {
          skipped.push({
            name: nameMap.get(sid) ?? sid,
            reason: missingCategoryMessage(r.missing),
          });
          continue;
        }
        const { status: _s, hasExam: _h, ...fields } = r;
        const payload = {
          student_id: sid,
          subject_id: subjectScope,
          ...fields,
          is_outdated: false,
          calculated_at: new Date().toISOString(),
        };
        const ex = existingMap.get(sid);
        if (ex) updates.push({ id: ex, payload });
        else inserts.push(payload);
      }

      if (inserts.length > 0) {
        const { error } = await supabase.from("calculated_results").insert(inserts);
        if (error) throw error;
      }
      for (const u of updates) {
        const { error } = await supabase.from("calculated_results").update(u.payload).eq("id", u.id);
        if (error) throw error;
      }

      const calculated = ids.length - skipped.length;
      toast.success(
        `Grades calculated for ${calculated} student${calculated === 1 ? "" : "s"}.` +
          (skipped.length > 0
            ? ` ${skipped.length} student${skipped.length === 1 ? "" : "s"} skipped due to missing entries.`
            : ""),
      );
      setConfirmCalcAll(false);
      if (skipped.length > 0) setSkippedInfo({ calculated, skipped });
      await loadAll();
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to calculate grades");
    } finally {
      setCalculating(false);
    }
  };

  const resetAllScores = async () => {
    if (students.length === 0) {
      setConfirmResetAll(false);
      return;
    }
    setResetting(true);
    try {
      const ids = students.map((s) => s.id);

      const tables = ["score_entries", "exam_scores", "calculated_results"] as const;
      for (const t of tables) {
        let q = supabase.from(t).delete().in("student_id", ids);
        if (subjectScope) q = q.eq("subject_id", subjectScope);
        else q = q.is("subject_id", null);
        const { error } = await q;
        if (error) throw error;
      }

      toast.success(`All scores have been reset for ${klass?.name ?? "this class"}.`);
      setConfirmResetAll(false);
      await loadAll();
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to reset scores");
    } finally {
      setResetting(false);
    }
  };

  // ---- Filtering / sorting ----
  const subjectScope = isClassTeacher ? activeSubject : null;
  const gradeFor = (sid: string): number | null => {
    const r = results.find(
      (x) => x.student_id === sid && (subjectScope ? x.subject_id === subjectScope : x.subject_id === null),
    );
    return r ? Number(r.final_grade) : null;
  };

  const storedResultFor = (sid: string): ResultFull | null => {
    return (
      resultsFull.find(
        (x) => x.student_id === sid && (subjectScope ? x.subject_id === subjectScope : x.subject_id === null),
      ) ?? null
    );
  };

  const rowCalcInfo = (sid: string): {
    missing: ScoreEntry["category"][];
    outdated: boolean;
  } => {
    const entries = entriesByStudent[sid] ?? [];
    const bestCw = bestEntry(entries, "classwork");
    const bestCt = bestEntry(entries, "class_test");
    const bestHw = bestEntry(entries, "homework");
    const missing: ScoreEntry["category"][] = [];
    if (!bestCw) missing.push("classwork");
    if (!bestCt) missing.push("class_test");
    if (!bestHw) missing.push("homework");
    const stored = storedResultFor(sid);
    let outdated = false;
    if (stored && missing.length === 0) {
      if (
        (stored.best_classwork_entry_id && bestCw && stored.best_classwork_entry_id !== bestCw.id) ||
        (stored.best_classtest_entry_id && bestCt && stored.best_classtest_entry_id !== bestCt.id) ||
        (stored.best_homework_entry_id && bestHw && stored.best_homework_entry_id !== bestHw.id)
      ) {
        outdated = true;
      }
    }
    return { missing, outdated };
  };

  const recalcOne = async (sid: string) => {
    const entries = entriesByStudent[sid] ?? [];
    // Load exam score for this student in scope
    let exQ = supabase.from("exam_scores").select("score").eq("student_id", sid);
    exQ = subjectScope ? exQ.eq("subject_id", subjectScope) : exQ.is("subject_id", null);
    const { data: ex } = await exQ.maybeSingle();
    const exam = ex ? Number(ex.score) : null;
    const r = calculateResult(entries, exam, settings);
    if (r.status === "missing") {
      toast.error(missingCategoryMessage(r.missing));
      return;
    }
    const { status: _s, hasExam: _h, ...fields } = r;
    const payload = {
      student_id: sid,
      subject_id: subjectScope,
      ...fields,
      is_outdated: false,
      calculated_at: new Date().toISOString(),
    };
    let existQ = supabase.from("calculated_results").select("id").eq("student_id", sid);
    existQ = subjectScope ? existQ.eq("subject_id", subjectScope) : existQ.is("subject_id", null);
    const { data: existing } = await existQ.maybeSingle();
    if (existing?.id) {
      const { error } = await supabase.from("calculated_results").update(payload).eq("id", existing.id);
      if (error) return toast.error(safeMsg(error));
    } else {
      const { error } = await supabase.from("calculated_results").insert(payload);
      if (error) return toast.error(safeMsg(error));
    }
    toast.success("Grade recalculated");
    await loadAll();
  };

  const outdatedCount = students.filter((st) => storedResultFor(st.id)?.is_outdated).length;
  const studentIdList = useMemo(() => students.map((st) => st.id), [students]);

  // Same counting as the homepage overview: Given is the highest student count per subject group.
  const grouped = useMemo(
    () => groupedActivity(students.map((s) => s.id), Object.values(entriesByStudent).flat().map((e) => ({ student_id: e.student_id ?? "", category: e.category, group: e.subject_id ?? "" }))),
    [students, entriesByStudent],
  );
  const classMaxes = grouped.given;

  const statusFor = (sid: string): StudentStatus => {
    const st = studentStatus(activity[sid] ?? emptyActivity(), classMaxes);
    if (st === "not_started") return st;
    const sh = grouped.students[sid]?.short;
    return sh && sh.homework + sh.classwork + sh.class_test > 0 ? "behind" : st;
  };

  const visible = useMemo(() => {
    let arr = students.filter((s) => s.name.toLowerCase().includes(search.toLowerCase().trim()));
    if (statusFilter !== "all") {
      arr = arr.filter((s) => {
        const st = statusFor(s.id);
        if (statusFilter === "not_started") return st === "not_started";
        return st === "behind" || st === "not_started";
      });
    }
    arr = [...arr].sort((a, b) => {
      if (sort === "az") return a.name.localeCompare(b.name);
      if (sort === "za") return b.name.localeCompare(a.name);
      const ga = gradeFor(a.id);
      const gb = gradeFor(b.id);
      if (ga == null && gb == null) return a.name.localeCompare(b.name);
      if (ga == null) return 1;
      if (gb == null) return -1;
      return sort === "high" ? gb - ga : ga - gb;
    });
    return arr;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [students, search, sort, results, subjectScope, statusFilter, activity, classMaxes]);

  const noSubjectsYet = isClassTeacher && subjects.length === 0;

  const summaryStudents = useMemo(
    () => students.map((s) => ({ id: s.id, name: s.name, activity: activity[s.id] ?? emptyActivity() })),
    [students, activity],
  );
  const activeSubjectName = isClassTeacher
    ? subjects.find((s) => s.id === activeSubject)?.subject_name ?? null
    : null;

  return (
    <>
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to classes
      </Link>

      <div className="mt-3 flex items-end justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          {klass && (
            <InlineEdit
              value={klass.name}
              onSave={renameClass}
              className="text-3xl font-bold"
            />
          )}
          <p className="text-muted-foreground mt-1">
            {students.length} student{students.length === 1 ? "" : "s"}
            {isClassTeacher && subjects.length > 0 && ` · ${subjects.length} subject${subjects.length === 1 ? "" : "s"}`}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button
            variant="outline"
            onClick={() =>
              navigate({
                to: "/class-summary/$classId",
                params: { classId },
                search: { subject: subjectScope ?? undefined } as any,
              })
            }
          >
            <Printer className="h-4 w-4 mr-1.5" /> Print Class Summary
          </Button>
          {isClassTeacher && (
            <Button variant="outline" onClick={() => setAddSubjectOpen(true)}>
              <Plus className="h-4 w-4 mr-1.5" /> Subject
            </Button>
          )}
          <Button
            variant="outline"
            onClick={exportStudents}
            disabled={students.length === 0}
            title="Download student names as Excel (no grades)"
          >
            <Download className="h-4 w-4 mr-1.5" /> Export
          </Button>
          <Button variant="outline" asChild>
            <label className="cursor-pointer">
              <Upload className="h-4 w-4 mr-1.5" /> Import
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImportFile(f);
                  e.target.value = "";
                }}
              />
            </label>
          </Button>
          <Button onClick={() => setAddStudentOpen(true)}>
            <Plus className="h-4 w-4 mr-1.5" /> Students
          </Button>
        </div>
      </div>

      {/* Batch operations toolbar — separated visually */}
      {students.length > 0 && (!isClassTeacher || activeSubject) && (
        <div className="mt-4 flex items-center gap-3 flex-wrap rounded-md border bg-card/50 px-3 py-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Batch
            {isClassTeacher && subjects.find((s) => s.id === activeSubject) && (
              <> · {subjects.find((s) => s.id === activeSubject)?.subject_name}</>
            )}
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setConfirmCalcAll(true)}
            disabled={calculating || resetting}
          >
            <Calculator className="h-4 w-4 mr-1.5" />
            {calculating ? "Calculating…" : "Calculate All"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={exportMidterm}
            disabled={calculating || resetting}
            title="Download midterm scores as CSV (Section A/B)"
          >
            <Download className="h-4 w-4 mr-1.5" /> Midterm CSV
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={exportCaExam}
            disabled={calculating || resetting}
            title="Download CA totals (/100) and Exam totals (/100) as CSV"
          >
            <Download className="h-4 w-4 mr-1.5" /> CA & Exam CSV
          </Button>

          <Button size="sm" variant="outline" asChild disabled={calculating || resetting}>
            <label className="cursor-pointer">
              <Upload className="h-4 w-4 mr-1.5" /> Import Midterm
              <input
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void importMidtermFile(f);
                  e.target.value = "";
                }}
              />
            </label>
          </Button>
          <div className="flex-1" />
          <Button
            size="sm"
            variant="outline"
            className="border-amber-500/60 text-amber-700 hover:bg-amber-500/10 hover:text-amber-800 dark:text-amber-400 dark:hover:text-amber-300"
            onClick={() => setResetCwHwOpen(true)}
            disabled={calculating || resetting}
          >
            <RefreshCw className="h-4 w-4 mr-1.5" /> Reset Classwork and Homework
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => setConfirmResetAll(true)}
            disabled={calculating || resetting}
          >
            <RefreshCw className="h-4 w-4 mr-1.5" />
            {resetting ? "Resetting…" : "Reset All Scores"}
          </Button>
        </div>
      )}

      {outdatedCount > 0 && (
        <div className="mt-4 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          Classwork and Homework were reset. Grades for {outdatedCount} student{outdatedCount === 1 ? "" : "s"} are outdated. Recalculate to update them.
        </div>
      )}

      {/* Subject tabs (class teacher only) */}
      {isClassTeacher && subjects.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {subjects.map((s) => (
            <SubjectTab
              key={s.id}
              subject={s}
              active={activeSubject === s.id}
              onClick={() => setActiveSubject(s.id)}
              onRename={(name) => renameSubject(s.id, name)}
              onDelete={() => setConfirmDeleteSubject(s)}
            />
          ))}
        </div>
      )}

      {/* Activity summary panel (collapsible) */}
      {students.length > 0 && (!isClassTeacher || activeSubject) && (
        <ActivitySummaryPanel
          className={klass?.name ?? "class"}
          students={summaryStudents}
          subjectLabel={activeSubjectName}
        />
      )}

      {students.length > 0 && (!isClassTeacher || activeSubject) && (
        <div className="mt-6 flex items-center gap-2 flex-wrap">
          <Button size="sm" onClick={() => setBatchMode('bulk')}><Plus className="h-4 w-4" />Bulk Entry</Button>
          <Button size="sm" variant="secondary" onClick={() => setBatchMode('exercise')}><ClipboardList className="h-4 w-4" />Add Exercise</Button>
          <span className="text-xs uppercase tracking-wide text-muted-foreground mr-1">Full Marks:</span>
          {(["classwork", "class_test", "homework"] as const).map((c) => (
            <Button key={c} variant="outline" size="sm" onClick={() => setFullMarksCat(c)}>
              <Award className="h-4 w-4" /> {c === "classwork" ? "Classwork" : c === "class_test" ? "Class Tests" : "Homework"}
            </Button>
          ))}
        </div>
      )}
      <ResetCwHwDialog
        open={resetCwHwOpen}
        onOpenChange={setResetCwHwOpen}
        classId={classId}
        className={klass?.name ?? "this class"}
        studentIds={studentIdList}
        subjectId={isClassTeacher ? activeSubject : null}
        subjectName={isClassTeacher ? activeSubjectName ?? null : null}
        onDone={() => { void loadAll(); void loadActivity(); }}
      />
      <FullMarksDialog
        open={!!fullMarksCat}
        classId={classId}
        category={fullMarksCat}
        studentIds={students.map((s) => s.id)}
        subjectId={isClassTeacher ? activeSubject : null}
        subjectLabel={activeSubjectName}
        onClose={() => setFullMarksCat(null)}
        onDone={() => { void loadAll(); void loadActivity(); }}
      />
      <BatchScoreDialog mode={batchMode} classId={classId} subjectId={subjectScope} subjectName={isClassTeacher ? activeSubjectName ?? null : null} students={students} onClose={() => setBatchMode(null)} onDone={() => {void loadAll();void loadActivity();}} />
      {(!isClassTeacher || activeSubject) && <ClassTestTools classId={classId} className={klass?.name ?? 'Class'} subjectId={subjectScope} subjectName={isClassTeacher ? activeSubjectName ?? null : null} students={students} revision={entriesByStudent} onDone={() => { void loadAll(); void loadActivity(); }} />}

      {/* Sort + search + status filter */}
      <div className="mt-6 flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search students…"
            className="pl-9"
          />
        </div>
        <div className="inline-flex rounded-md border bg-card p-1 gap-1">
          {(Object.keys(SORT_LABELS) as Sort[]).map((s) => (
            <button
              key={s}
              onClick={() => setSort(s)}
              className={
                "px-3 py-1.5 text-xs font-medium rounded transition " +
                (sort === s
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted")
              }
            >
              {SORT_LABELS[s]}
            </button>
          ))}
        </div>
        <div className="inline-flex rounded-md border bg-card p-1 gap-1">
          {([
            { k: "all", label: "All Students" },
            { k: "behind", label: "Behind" },
            { k: "not_started", label: "Not Started" },
          ] as const).map((f) => (
            <button
              key={f.k}
              onClick={() => setStatusFilter(f.k)}
              className={
                "px-3 py-1.5 text-xs font-medium rounded transition " +
                (statusFilter === f.k
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted")
              }
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Legend */}
      {students.length > 0 && (
        <div className="mt-3 flex items-center gap-4 flex-wrap text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Up to date
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Behind classmates
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-destructive" /> No entries recorded
          </span>
        </div>
      )}

      {/* Students list */}
      <div className="mt-4">
        {loading ? (
          <div className="text-muted-foreground">Loading…</div>
        ) : noSubjectsYet ? (
          <Card className="p-10 text-center border-dashed">
            <h3 className="font-semibold">Add a subject first</h3>
            <p className="text-sm text-muted-foreground mt-1">
              As a Class Teacher, marks are recorded per subject. Add at least one subject to get started.
            </p>
            <Button className="mt-4" onClick={() => setAddSubjectOpen(true)}>
              <Plus className="h-4 w-4 mr-1.5" /> Add subject
            </Button>
          </Card>
        ) : students.length === 0 ? (
          <Card className="p-10 text-center border-dashed">
            <h3 className="font-semibold">No students yet</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Add students one at a time or paste a list.
            </p>
            <Button className="mt-4" onClick={() => setAddStudentOpen(true)}>
              <Plus className="h-4 w-4 mr-1.5" /> Add students
            </Button>
          </Card>
        ) : visible.length === 0 ? (
          <div className="text-center text-muted-foreground py-10">No matches.</div>
        ) : (
          <Card className="overflow-hidden">
            <ul className="divide-y">
              {visible.map((s) => {
                const g = gradeFor(s.id);
                const a = activity[s.id] ?? emptyActivity();
                const st = statusFor(s.id);
                const info = rowCalcInfo(s.id);
                const badge =
                  st === "up_to_date"
                    ? { text: "Up to Date", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30" }
                    : st === "not_started"
                      ? { text: "Not Started", cls: "bg-destructive/15 text-destructive border-destructive/30" }
                      : { text: "Behind", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30" };
                return (
                  <li
                    key={s.id}
                    className="px-4 py-3 hover:bg-muted/40 transition group"
                  >
                  <div className="flex items-center gap-3 flex-wrap md:flex-nowrap">
                    <div className="min-w-0 flex-1">
                      <InlineEdit value={s.name} onSave={(v) => renameStudent(s.id, v)} />
                      {/* Mobile activity counts */}
                      <div className="mt-1 flex items-center gap-3 text-xs md:hidden">
                        <span className="inline-flex items-center gap-1">
                          <Pencil className="h-3 w-3 text-sky-500" />
                          <span className={countCellClass(a.homework, classMaxes.homework)}>{a.homework}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <BookOpen className="h-3 w-3 text-indigo-500" />
                          <span className={countCellClass(a.classwork, classMaxes.classwork)}>{a.classwork}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <ClipboardList className="h-3 w-3 text-violet-500" />
                          <span className={countCellClass(a.class_test, classMaxes.class_test)}>{a.class_test}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Award className="h-3 w-3 text-amber-500" />
                          {a.examDone ? (
                            <Check className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </span>
                      </div>
                    </div>
                    {/* Desktop activity counts */}
                    <div
                      className="hidden md:flex items-center gap-3 text-xs tabular-nums"
                      title="Homework / Classwork / Tests / Exam"
                    >
                      <span className="inline-flex items-center gap-1 w-10 justify-end">
                        <Pencil className="h-3 w-3 text-sky-500" />
                        <span className={countCellClass(a.homework, classMaxes.homework)}>{a.homework}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 w-10 justify-end">
                        <BookOpen className="h-3 w-3 text-indigo-500" />
                        <span className={countCellClass(a.classwork, classMaxes.classwork)}>{a.classwork}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 w-10 justify-end">
                        <ClipboardList className="h-3 w-3 text-violet-500" />
                        <span className={countCellClass(a.class_test, classMaxes.class_test)}>{a.class_test}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 w-10 justify-end">
                        <Award className="h-3 w-3 text-amber-500" />
                        {a.examDone ? (
                          <Check className="h-3 w-3 text-emerald-500" />
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </span>
                    </div>
                    {storedResultFor(s.id)?.is_outdated && (
                      <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
                        Outdated. Recalculate required.
                      </span>
                    )}
                    <div
                      className={
                        "px-2.5 py-1 rounded text-sm font-semibold tabular-nums min-w-[64px] text-center " +
                        gradeColorClass(g) +
                        (storedResultFor(s.id)?.is_outdated ? " opacity-40" : "")
                      }
                    >
                      {g != null ? g.toFixed(1) : "—"}
                    </div>
                    <span
                      className={
                        "hidden lg:inline-flex items-center text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border " +
                        badge.cls
                      }
                    >
                      {badge.text}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setMarksFor(s)}
                      disabled={isClassTeacher && !activeSubject}
                    >
                      <Calculator className="h-3.5 w-3.5 mr-1" /> Marks
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        navigate({
                          to: "/summary/$studentId",
                          params: { studentId: s.id },
                          search: { subject: subjectScope ?? undefined } as any,
                        })
                      }
                    >
                      <FileText className="h-3.5 w-3.5 mr-1" /> Summary
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Actions for ${s.name}`}><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <span title={moveReason ?? undefined}><DropdownMenuItem disabled={!!moveReason} onSelect={() => setMoveFor(s)}><ArrowRight className="size-4" />Move to another class</DropdownMenuItem></span>
                        <DropdownMenuItem className="text-destructive" onSelect={() => setConfirmDeleteStudent(s)}><Trash2 className="size-4" />Delete student</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  {info.missing.length > 0 && (
                    <div className="mt-2 rounded border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                      {missingCategoryMessage(info.missing)}
                    </div>
                  )}
                  {info.missing.length === 0 && info.outdated && (
                    <div className="mt-2 rounded border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-3">
                      <span>A new best score has been detected. Recalculate to update this student's grade.</span>
                      <Button size="sm" variant="outline" onClick={() => void recalcOne(s.id)}>
                        <RefreshCw className="h-3.5 w-3.5 mr-1" /> Recalculate
                      </Button>
                    </div>
                  )}
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </div>

      {/* Add students */}
      <Dialog open={addStudentOpen} onOpenChange={setAddStudentOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add students</DialogTitle>
            <DialogDescription>One name per line. Paste a full list.</DialogDescription>
          </DialogHeader>
          <Textarea
            value={addStudentText}
            onChange={(e) => setAddStudentText(e.target.value)}
            placeholder={"Adaeze Okeke\nKwame Mensah\nLina Nakamura"}
            rows={8}
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddStudentOpen(false)}>Cancel</Button>
            <Button onClick={addStudents}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add subject */}
      <Dialog open={addSubjectOpen} onOpenChange={setAddSubjectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add subject</DialogTitle>
            <DialogDescription>e.g. Mathematics, English, Science.</DialogDescription>
          </DialogHeader>
          <Input
            value={newSubject}
            onChange={(e) => setNewSubject(e.target.value)}
            placeholder="Mathematics"
            maxLength={60}
            autoFocus
            onKeyDown={(e) => e.key === "Enter" && addSubject()}
          />
          <div className="flex flex-wrap gap-2 mt-1">
            {["Mathematics", "English Language", "Science", "Computing", "French", "Creative Arts"].map(
              (q) => (
                <button
                  key={q}
                  onClick={() => setNewSubject(q)}
                  className="text-xs px-2 py-1 rounded border bg-muted/40 hover:bg-muted"
                >
                  {q}
                </button>
              ),
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddSubjectOpen(false)}>Cancel</Button>
            <Button onClick={addSubject}>Add subject</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!confirmDeleteStudent}
        onOpenChange={(o) => !o && setConfirmDeleteStudent(null)}
        title={`Remove ${confirmDeleteStudent?.name ?? "student"}?`}
        description="All recorded marks for this student will be deleted."
        onConfirm={() => { void deleteStudent(); }}
      />
      <ConfirmDialog
        open={!!confirmDeleteSubject}
        onOpenChange={(o) => !o && setConfirmDeleteSubject(null)}
        title={`Delete ${confirmDeleteSubject?.subject_name ?? "subject"}?`}
        description="All marks recorded under this subject for every student in the class will be deleted."
        onConfirm={() => { void deleteSubject(); }}
      />

      <ConfirmDialog
        open={confirmCalcAll}
        onOpenChange={setConfirmCalcAll}
        title="Calculate grades for all students?"
        description="This will calculate averages and final grades for all students in this class. Do you want to continue?"
        confirmText={calculating ? "Calculating…" : "Confirm"}
        destructive={false}
        onConfirm={() => { void calculateAll(); }}
      />

      <ConfirmDialog
        open={confirmResetAll}
        onOpenChange={setConfirmResetAll}
        title="Reset ALL scores in this class?"
        description="Warning. This will permanently delete all scores and calculated results for every student in this class. This action cannot be undone. Are you sure you want to continue?"
        confirmText={resetting ? "Resetting…" : "Confirm reset"}
        destructive={true}
        onConfirm={() => { void resetAllScores(); }}
      />

      <Dialog open={!!skippedInfo} onOpenChange={(o) => !o && setSkippedInfo(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Calculation complete</DialogTitle>
            <DialogDescription>
              Grades calculated for {skippedInfo?.calculated ?? 0} student{skippedInfo?.calculated === 1 ? "" : "s"}.
              {" "}
              {skippedInfo?.skipped.length ?? 0} student{skippedInfo?.skipped.length === 1 ? "" : "s"} skipped due to missing entries.
            </DialogDescription>
          </DialogHeader>
          {skippedInfo && skippedInfo.skipped.length > 0 && (
            <div className="max-h-64 overflow-auto rounded-md border bg-muted/30 p-3 text-sm space-y-1.5">
              {skippedInfo.skipped.map((s, i) => (
                <div key={i}>
                  <span className="font-medium">{s.name}</span>
                  <span className="text-muted-foreground"> — {s.reason}</span>
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setSkippedInfo(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {moveFor && <MoveStudentDialog student={moveFor} sourceId={classId} onClose={() => setMoveFor(null)} onMoved={async () => { await loadAll(); }} />}
      {marksFor && (
        <MarksDialog
          open={!!marksFor}
          onClose={() => setMarksFor(null)}
          studentId={marksFor.id}
          classId={classId}
          studentName={marksFor.name}
          subjectId={subjectScope}
          settings={settings}
          onCalculated={() => { void loadAll(); void loadActivity(); }}
        />
      )}

      {/* Import preview / confirm */}
      <Dialog open={!!importPreview} onOpenChange={(o) => !o && !importing && setImportPreview(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import students</DialogTitle>
            <DialogDescription>
              Found {importPreview?.length ?? 0} name{importPreview?.length === 1 ? "" : "s"} in the
              first column. Review before adding to <strong>{klass?.name}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-64 overflow-auto rounded-md border bg-muted/30 p-3 text-sm">
            {importPreview && importPreview.length > 0 ? (
              <ol className="list-decimal pl-5 space-y-1">
                {importPreview.slice(0, 200).map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
                {importPreview.length > 200 && (
                  <li className="list-none text-muted-foreground italic">
                    …and {importPreview.length - 200} more
                  </li>
                )}
              </ol>
            ) : (
              <div className="text-muted-foreground">No names detected.</div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setImportPreview(null)}
              disabled={importing}
            >
              Cancel
            </Button>
            <Button onClick={confirmImport} disabled={importing || !importPreview?.length}>
              {importing ? "Importing…" : `Import ${importPreview?.length ?? 0}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function SubjectTab({
  subject,
  active,
  onClick,
  onRename,
  onDelete,
}: {
  subject: Subject;
  active: boolean;
  onClick: () => void;
  onRename: (name: string) => Promise<void>;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(subject.subject_name);

  const save = async () => {
    const trimmed = draft.trim();
    if (!trimmed) return toast.error("Subject name cannot be empty");
    if (trimmed === subject.subject_name) {
      setEditing(false);
      return;
    }
    try {
      await onRename(trimmed);
      setEditing(false);
    } catch {
      // toast handled
    }
  };

  if (editing) {
    return (
      <div className="inline-flex items-center gap-1 bg-card border rounded-md px-2 py-1">
        <Input
          autoFocus
          value={draft}
          maxLength={60}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
            if (e.key === "Escape") setEditing(false);
          }}
          className="h-7 w-40"
        />
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={save}>✓</Button>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditing(false)}>
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
    );
  }

  return (
    <div
      className={
        "group inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-sm transition cursor-pointer " +
        (active
          ? "bg-primary text-primary-foreground border-primary shadow-sm"
          : "bg-card hover:bg-muted")
      }
      onClick={onClick}
    >
      <span className="font-medium">{subject.subject_name}</span>
      <button
        onClick={(e) => {
          e.stopPropagation();
          setEditing(true);
        }}
        className={
          "rounded p-0.5 transition " +
          (active ? "hover:bg-white/20" : "opacity-0 group-hover:opacity-100 hover:bg-muted-foreground/10")
        }
        aria-label="Rename subject"
      >
        <Pencil className="h-3 w-3" />
      </button>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        className={
          "rounded p-0.5 transition " +
          (active ? "hover:bg-white/20" : "opacity-0 group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive")
        }
        aria-label="Delete subject"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}
