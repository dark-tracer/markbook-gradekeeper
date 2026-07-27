export type Settings = {
  classwork_weight: number;
  classtest_weight: number;
  homework_weight: number;
  ca_percentage: number;
  exam_percentage: number;
};

export const DEFAULT_SETTINGS: Settings = {
  classwork_weight: 40,
  classtest_weight: 40,
  homework_weight: 20,
  ca_percentage: 30,
  exam_percentage: 70,
};

export type ScoreEntry = {
  category: "classwork" | "class_test" | "homework";
  score: number;
  total_possible: number;
};

function convertCategory(entries: ScoreEntry[], cat: ScoreEntry["category"], weight: number) {
  const filtered = entries.filter((e) => e.category === cat);
  const totalScore = filtered.reduce((s, e) => s + Number(e.score), 0);
  const totalPossible = filtered.reduce((s, e) => s + Number(e.total_possible), 0);
  if (totalPossible === 0) return 0;
  return (totalScore / totalPossible) * weight;
}

export function calculateResult(
  entries: ScoreEntry[],
  examScore: number | null,
  settings: Settings,
) {
  const classwork_converted = convertCategory(entries, "classwork", settings.classwork_weight);
  const classtest_converted = convertCategory(entries, "class_test", settings.classtest_weight);
  const homework_converted = convertCategory(entries, "homework", settings.homework_weight);
  const ca_total = classwork_converted + classtest_converted + homework_converted;
  const ca_converted = ca_total * (settings.ca_percentage / 100);
  const exam_converted = (examScore ?? 0) * (settings.exam_percentage / 100);
  const final_grade = ca_converted + exam_converted;
  return {
    classwork_converted: roundWhole(classwork_converted),
    classtest_converted: roundWhole(classtest_converted),
    homework_converted: roundWhole(homework_converted),
    ca_total: roundWhole(ca_total),
    ca_converted: roundWhole(ca_converted),
    exam_converted: roundWhole(exam_converted),
    final_grade: roundWhole(final_grade),
  };
}

function roundWhole(n: number) {
  return Math.round(n);
}

export function gradeColorClass(grade: number | null | undefined) {
  if (grade == null) return "bg-muted text-muted-foreground";
  if (grade >= 70) return "grade-high";
  if (grade >= 50) return "grade-mid";
  return "grade-low";
}

// BECE grading scale
export type BeceGrade = {
  grade: number;
  descriptor: string;
};

export function beceGrade(score: number | null | undefined): BeceGrade | null {
  if (score == null || Number.isNaN(score)) return null;
  if (score >= 90) return { grade: 1, descriptor: "Excellent" };
  if (score >= 80) return { grade: 2, descriptor: "Very Good" };
  if (score >= 70) return { grade: 3, descriptor: "Good" };
  if (score >= 60) return { grade: 4, descriptor: "High Average" };
  if (score >= 55) return { grade: 5, descriptor: "Average" };
  if (score >= 50) return { grade: 6, descriptor: "Low Average" };
  if (score >= 40) return { grade: 7, descriptor: "Low" };
  if (score >= 35) return { grade: 8, descriptor: "Lowest" };
  return { grade: 9, descriptor: "Fail" };
}

export function beceGradeLabel(score: number | null | undefined): string {
  const g = beceGrade(score);
  if (!g) return "—";
  return `Grade ${g.grade}, ${g.descriptor}`;
}

// Color class for BECE grade column (mirrors final grade colors, extended to full BECE scale)
export function beceColorClass(score: number | null | undefined): string {
  const g = beceGrade(score);
  if (!g) return "bg-muted text-muted-foreground";
  if (g.grade <= 2) return "bece-darkgreen";
  if (g.grade <= 4) return "bece-green";
  if (g.grade <= 6) return "bece-amber";
  if (g.grade <= 8) return "bece-orange";
  return "bece-red";
}

// Compute ordinal positions where ties share the same rank, next rank skips.
// Returns map from studentId -> ordinal label like "1st", "2nd". Students with null grade excluded.
export function computePositions(
  rows: { id: string; final_grade: number | null }[],
): Map<string, string> {
  const ranked = rows
    .filter((r) => r.final_grade != null)
    .map((r) => ({ id: r.id, grade: r.final_grade as number }))
    .sort((a, b) => b.grade - a.grade);

  const result = new Map<string, string>();
  let currentRank = 0;
  let lastGrade: number | null = null;
  ranked.forEach((r, idx) => {
    if (lastGrade === null || r.grade !== lastGrade) {
      currentRank = idx + 1;
      lastGrade = r.grade;
    }
    result.set(r.id, ordinal(currentRank));
  });
  return result;
}

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
