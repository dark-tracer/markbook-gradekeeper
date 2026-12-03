export type DashboardClass = {
  id: string;
  name: string;
  created_at: string;
  is_archived: boolean;
  grade_level: string | null;
  stream: string | null;
  term_id: string | null;
  student_count: number;
};

export type ActivityGroup = {
  class_id: string | null;
  class_name: string | null;
  subject_id: string | null;
  subject_name: string | null;
  student_count: number;
  homework_given: number;
  classwork_given: number;
  class_test_given: number;
  homework_last: string | null;
  classwork_last: string | null;
  class_test_last: string | null;
  students_behind: number;
  has_subject_entries: boolean;
};

export type BehindStudent = {
  student_id: string;
  student_name: string;
  class_id: string;
  class_name: string;
  subject_id: string | null;
  subject_name: string | null;
  homework_count: number;
  classwork_count: number;
  class_test_count: number;
  homework_given: number;
  classwork_given: number;
  class_test_given: number;
  homework_short: number;
  classwork_short: number;
  class_test_short: number;
  total_missing: number;
  total_rows: number;
};

export type ClassFilter = "all" | "pinned" | "term";
export type ClassSort = "behind" | "name" | "students";
export type BehindCategory = "all" | "homework" | "classwork" | "class_test";

export function firstName(fullName: string) {
  return fullName.trim().split(/\s+/)[0] || "there";
}

export function greeting(now = new Date()) {
  const hour = now.getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

export function visibleClasses(
  rows: DashboardClass[],
  options: { archivedOnly: boolean; filter: ClassFilter; activeTerm: string; pinned: string[]; sort: ClassSort; behind: Record<string, number> },
) {
  const filtered = rows.filter((row) => {
    if (options.archivedOnly ? !row.is_archived : row.is_archived) return false;
    if (options.filter === "pinned" && !options.pinned.includes(row.id)) return false;
    if (options.filter === "term" && row.term_id !== options.activeTerm) return false;
    return true;
  });
  return filtered.sort((a, b) => {
    if (options.sort === "name") return a.name.localeCompare(b.name);
    if (options.sort === "students") return b.student_count - a.student_count || a.name.localeCompare(b.name);
    return (options.behind[b.id] ?? 0) - (options.behind[a.id] ?? 0) || a.name.localeCompare(b.name);
  });
}

export function activityByClass(groups: ActivityGroup[]) {
  const result: Record<string, { homework: number; classwork: number; class_test: number; subjects: string[] }> = {};
  for (const group of groups) {
    if (!group.class_id) continue;
    const current = result[group.class_id] ?? { homework: 0, classwork: 0, class_test: 0, subjects: [] };
    current.homework += group.homework_given;
    current.classwork += group.classwork_given;
    current.class_test += group.class_test_given;
    if (group.subject_name && !current.subjects.includes(group.subject_name)) current.subjects.push(group.subject_name);
    result[group.class_id] = current;
  }
  return result;
}

export function behindByClass(rows: BehindStudent[]) {
  const result: Record<string, number> = {};
  const seen = new Set<string>();
  for (const row of rows) {
    const key = `${row.class_id}:${row.student_id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result[row.class_id] = (result[row.class_id] ?? 0) + 1;
  }
  return result;
}

export type CombinedBehind = {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  subjectId: string | null;
  homework: number;
  classwork: number;
  class_test: number;
  total: number;
};

export function combineBehind(rows: BehindStudent[], category: BehindCategory = "all"): CombinedBehind[] {
  const combined = new Map<string, CombinedBehind>();
  for (const row of rows) {
    const key = `${row.class_id}:${row.student_id}`;
    const current = combined.get(key) ?? {
      id: key,
      studentId: row.student_id,
      studentName: row.student_name,
      classId: row.class_id,
      className: row.class_name,
      subjectId: row.subject_id,
      homework: 0,
      classwork: 0,
      class_test: 0,
      total: 0,
    };
    current.homework += row.homework_short;
    current.classwork += row.classwork_short;
    current.class_test += row.class_test_short;
    combined.set(key, current);
  }
  return [...combined.values()]
    .map((row) => ({ ...row, total: category === "all" ? row.homework + row.classwork + row.class_test : row[category] }))
    .filter((row) => row.total > 0)
    .sort((a, b) => b.total - a.total || a.studentName.localeCompare(b.studentName));
}

export function classTip(rows: CombinedBehind[]) {
  const byClass = new Map<string, { className: string; students: number; homework: number; classwork: number; class_test: number }>();
  for (const row of rows) {
    const current = byClass.get(row.classId) ?? { className: row.className, students: 0, homework: 0, classwork: 0, class_test: 0 };
    current.students++;
    current.homework += row.homework;
    current.classwork += row.classwork;
    current.class_test += row.class_test;
    byClass.set(row.classId, current);
  }
  const selected = [...byClass.values()].sort((a, b) => b.students - a.students || a.className.localeCompare(b.className))[0];
  if (!selected) return null;
  const categories = [
    { key: "homework" as const, label: "Homework", missing: selected.homework },
    { key: "classwork" as const, label: "Classwork", missing: selected.classwork },
    { key: "class_test" as const, label: "Class tests", missing: selected.class_test },
  ].sort((a, b) => b.missing - a.missing);
  const category = categories[0]!;
  return { ...selected, category: category.key, label: category.label, missing: category.missing };
}

export function relativeTime(iso: string, now = new Date()) {
  const minutes = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
