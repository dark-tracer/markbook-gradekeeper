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
  id?: string;
  category: "classwork" | "class_test" | "homework";
  score: number;
  total_possible: number;
};

export const CATEGORY_LABEL: Record<ScoreEntry["category"], string> = {
  classwork: "Classwork",
  class_test: "Class Tests",
  homework: "Homework",
};

export function bestEntry<T extends ScoreEntry>(
  entries: T[],
  cat: ScoreEntry["category"],
): T | null {
  const filtered = entries.filter(
    (e) => e.category === cat && Number(e.total_possible) > 0,
  );
  if (filtered.length === 0) return null;
  let best = filtered[0];
  let bestPct = Number(best.score) / Number(best.total_possible);
  for (let i = 1; i < filtered.length; i++) {
    const e = filtered[i];
    const p = Number(e.score) / Number(e.total_possible);
    if (p > bestPct) {
      bestPct = p;
      best = e;
    }
  }
  return best;
}

export type CalcOk = {
  status: "ok";
  classwork_converted: number;
  classtest_converted: number;
  homework_converted: number;
  ca_total: number;
  ca_converted: number;
  exam_converted: number | null;
  final_grade: number | null;
  best_classwork_entry_id: string | null;
  best_classtest_entry_id: string | null;
  best_homework_entry_id: string | null;
  hasExam: boolean;
};
export type CalcMissing = {
  status: "missing";
  missing: ScoreEntry["category"][];
};
export type CalcResult = CalcOk | CalcMissing;

export function calculateResult(
  entries: ScoreEntry[],
  examScore: number | null,
  settings: Settings,
): CalcResult {
  const bestCw = bestEntry(entries, "classwork");
  const bestCt = bestEntry(entries, "class_test");
  const bestHw = bestEntry(entries, "homework");

  const missing: ScoreEntry["category"][] = [];
  if (!bestCw) missing.push("classwork");
  if (!bestCt) missing.push("class_test");
  if (!bestHw) missing.push("homework");
  if (missing.length > 0) return { status: "missing", missing };

  const cw =
    (Number(bestCw!.score) / Number(bestCw!.total_possible)) *
    settings.classwork_weight;
  const ct =
    (Number(bestCt!.score) / Number(bestCt!.total_possible)) *
    settings.classtest_weight;
  const hw =
    (Number(bestHw!.score) / Number(bestHw!.total_possible)) *
    settings.homework_weight;
  const ca_total = cw + ct + hw;
  const ca_converted = ca_total * (settings.ca_percentage / 100);
  const hasExam = examScore != null;
  const exam_converted = hasExam ? examScore! * (settings.exam_percentage / 100) : null;
  const final_grade = hasExam ? ca_converted + (exam_converted ?? 0) : null;

  return {
    status: "ok",
    classwork_converted: roundWhole(cw),
    classtest_converted: roundWhole(ct),
    homework_converted: roundWhole(hw),
    ca_total: roundWhole(ca_total),
    ca_converted: roundWhole(ca_converted),
    exam_converted: exam_converted == null ? null : roundWhole(exam_converted),
    final_grade: final_grade == null ? null : roundWhole(final_grade),
    best_classwork_entry_id: bestCw!.id ?? null,
    best_classtest_entry_id: bestCt!.id ?? null,
    best_homework_entry_id: bestHw!.id ?? null,
    hasExam,
  };
}

export function missingCategoryMessage(missing: ScoreEntry["category"][]): string {
  if (missing.length === 1) {
    return `Cannot calculate: no ${CATEGORY_LABEL[missing[0]]} entries recorded.`;
  }
  const labels = missing.map((m) => CATEGORY_LABEL[m]);
  return `Cannot calculate: no ${labels.join(", ")} entries recorded.`;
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
