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
    classwork_converted: round2(classwork_converted),
    classtest_converted: round2(classtest_converted),
    homework_converted: round2(homework_converted),
    ca_total: round2(ca_total),
    ca_converted: round2(ca_converted),
    exam_converted: round2(exam_converted),
    final_grade: round2(final_grade),
  };
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export function gradeColorClass(grade: number | null | undefined) {
  if (grade == null) return "bg-muted text-muted-foreground";
  if (grade >= 70) return "grade-high";
  if (grade >= 50) return "grade-mid";
  return "grade-low";
}
