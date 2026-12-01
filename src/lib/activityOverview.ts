// Pure helpers for the homepage Class Activity Overview (counts only, never scores).
export type BehindRow = {
  student_name: string; class_name: string; subject_name: string | null;
  homework_count: number; homework_given: number; classwork_count: number; classwork_given: number;
  class_test_count: number; class_test_given: number; total_missing: number;
};

export function countTone(count: number, given: number): "none" | "zero" | "partial" | "full" {
  if (given <= 0) return "none";
  if (count <= 0) return "zero";
  return count < given ? "partial" : "full";
}

export function relativeDays(iso: string | null, now = new Date()): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(now) - start(d)) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 30) { const w = Math.floor(days / 7); return `${w} week${w === 1 ? "" : "s"} ago`; }
  if (days < 365) { const m = Math.floor(days / 30); return `${m} month${m === 1 ? "" : "s"} ago`; }
  const y = Math.floor(days / 365); return `${y} year${y === 1 ? "" : "s"} ago`;
}

function field(v: string) {
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}
function safeName(v: string) {
  return /^[=+\-@]/.test(v) ? `'${v}` : v;
}

export function behindCsv(rows: BehindRow[]): string {
  const head = "Student Name,Class,Subject,Homework Count,Homework Given,Classwork Count,Classwork Given,Class Tests Count,Class Tests Given,Total Missing";
  const body = rows.map((r) => [field(safeName(r.student_name)), field(safeName(r.class_name)), field(safeName(r.subject_name ?? "")),
    r.homework_count, r.homework_given, r.classwork_count, r.classwork_given, r.class_test_count, r.class_test_given, r.total_missing].join(","));
  return "\uFEFF" + [head, ...body].join("\r\n");
}

export const behindCsvName = (d = new Date()) =>
  `MarkBook-Students-Behind-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.csv`;
