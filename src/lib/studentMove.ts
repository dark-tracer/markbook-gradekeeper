import { z } from "zod";

export const normalizeSubject = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();
export type MoveSubject = { id: string; name: string; records: number };
export type TargetSubject = { id: string; subject_name: string };
export const moveDetailsSchema = z.object({
  source: z.object({ id: z.string(), name: z.string(), term_id: z.string().nullable(), marks_locked: z.boolean() }),
  counts: z.object({ classwork: z.number(), homework: z.number(), class_test: z.number(), exams: z.number(), grades: z.number(), history: z.number(), midterms: z.number() }),
  subjects: z.array(z.object({ id: z.string(), name: z.string(), records: z.number() })),
  tests: z.array(z.number()),
});
export type MoveDetails = z.infer<typeof moveDetailsSchema>;
export const moveNoticesSchema = z.array(z.object({ id: z.string(), message: z.string(), target_id: z.string(), created_at: z.string() }));
export function defaultSubjectMapping(source: MoveSubject[], target: TargetSubject[]): Record<string, string> {
  return Object.fromEntries(source.map((subject) => [subject.id, target.find((item) => normalizeSubject(item.subject_name) === normalizeSubject(subject.name))?.id ?? "new"]));
}
export function validSubjectMapping(source: MoveSubject[], target: TargetSubject[], mapping: Record<string, string>): boolean {
  const selected = new Set<string>();
  for (const subject of source) {
    const choice = mapping[subject.id];
    if (!choice || (choice !== "new" && !target.some((item) => item.id === choice))) return false;
    const existing = choice === "new" ? target.find((item) => normalizeSubject(item.subject_name) === normalizeSubject(subject.name)) : target.find((item) => item.id === choice);
    const key = existing?.id ?? `new:${normalizeSubject(subject.name)}`;
    if (selected.has(key)) return false;
    selected.add(key);
  }
  return true;
}
export function moveBlockedReason(sourceName: string, locked: boolean, otherActiveClasses: number): string | null {
  if (locked) return `Unlock marks in ${sourceName} to move students.`;
  return otherActiveClasses === 0 ? "Create another class to move students." : null;
}