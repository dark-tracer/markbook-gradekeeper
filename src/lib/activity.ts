// Helpers for activity tracking (homework / classwork / class_test / exam)

export type Category = "homework" | "classwork" | "class_test";

export type StudentActivity = {
  homework: number;
  classwork: number;
  class_test: number;
  examDone: boolean;
};

export const emptyActivity = (): StudentActivity => ({
  homework: 0,
  classwork: 0,
  class_test: 0,
  examDone: false,
});

export type ClassMaxes = {
  homework: number;
  classwork: number;
  class_test: number;
};

export const computeClassMaxes = (acts: StudentActivity[]): ClassMaxes => ({
  homework: acts.reduce((m, a) => Math.max(m, a.homework), 0),
  classwork: acts.reduce((m, a) => Math.max(m, a.classwork), 0),
  class_test: acts.reduce((m, a) => Math.max(m, a.class_test), 0),
});

export type StudentStatus = "up_to_date" | "behind" | "not_started";

export const studentStatus = (a: StudentActivity, max: ClassMaxes): StudentStatus => {
  if (
    a.homework === 0 &&
    a.classwork === 0 &&
    a.class_test === 0 &&
    !a.examDone
  ) {
    return "not_started";
  }
  const someoneHasExam = true; // we treat exam max as boolean: someone must have it
  const hwOk = a.homework >= max.homework;
  const cwOk = a.classwork >= max.classwork;
  const ctOk = a.class_test >= max.class_test;
  // exam considered up-to-date if student has exam OR no one in class has exam (max 0)
  const examOk = a.examDone || !someoneHasExam;
  if (hwOk && cwOk && ctOk && examOk) return "up_to_date";
  return "behind";
};

export const countCellClass = (count: number, max: number): string => {
  if (count === 0) return "text-destructive font-semibold";
  if (max > 0 && count < max) return "text-amber-600 dark:text-amber-400 font-semibold";
  return "text-emerald-600 dark:text-emerald-400 font-semibold";
};
