import { z } from "zod";

const classFigure = z.object({
  id: z.string(),
  name: z.string(),
  is_archived: z.boolean(),
  students: z.number(),
  graded: z.number(),
  average: z.number().nullable(),
  highest: z.number().nullable(),
  lowest: z.number().nullable(),
});

export const analyticsResult = z.object({
  classCount: z.number(),
  subject: z.string().nullable(),
  passingScore: z.number().nullable(),
  subjects: z.array(z.object({ key: z.string(), label: z.string() })),
  classes: z.array(classFigure),
});

export type ClassFigure = z.infer<typeof classFigure>;
export type GradeFigure = ClassFigure & { average: number };
export type SortOrder = "highest" | "lowest" | "alphabetical";

export function classBand(average: number) {
  return average >= 70 ? "success" : average >= 50 ? "warning" : "destructive";
}

export function sortClasses(rows: ClassFigure[], order: SortOrder) {
  return [...rows].sort((a, b) => {
    const byName = a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
    if (order === "alphabetical" || a.average === b.average) return byName;
    if (a.average === null) return 1;
    if (b.average === null) return -1;
    return order === "highest" ? b.average - a.average : a.average - b.average;
  });
}

export function classComparison(rows: ClassFigure[]) {
  const graded = sortClasses(rows, "highest").filter((row): row is GradeFigure => row.average !== null);
  const highest = graded[0];
  const lowest = graded.at(-1);
  return {
    highest,
    lowest,
    gap: highest && lowest ? highest.average - lowest.average : null,
    mean: graded.length ? graded.reduce((sum, row) => sum + row.average, 0) / graded.length : null,
  };
}

export function toggleClass(selected: string[], id: string) {
  if (!selected.includes(id)) return [...selected, id];
  return selected.length === 1 ? selected : selected.filter((item) => item !== id);
}

export function isPassingScore(score: string) {
  return score === "" || (Number.isFinite(Number(score)) && Number(score) >= 0 && Number(score) <= 100);
}