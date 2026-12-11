export type CaExamResult = {
  ca_total: number | null;
  classwork_converted: number | null;
  classtest_converted: number | null;
  homework_converted: number | null;
};

export function csvField(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function caExamStudentRow(
  student: { id: string; name: string },
  index: number,
  result: CaExamResult | undefined,
  exam: number | undefined,
): string {
  const score = (value: number | null | undefined) => value == null ? '' : String(Math.round(value));
  return [
    csvField(student.id), '', `G${index + 1}`, csvField(student.name), '', '',
    score(result?.ca_total), score(exam), 'Present(P)',
    score(result?.classwork_converted), score(result?.classtest_converted), score(result?.homework_converted),
  ].join(',');
}