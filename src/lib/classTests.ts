export type TestEntry = { id: string; student_id: string; test_number: number | null; score: number; total_possible: number; created_at: string };
export type TestStudent = { id: string; name: string };
export function testOptions(entries: Pick<TestEntry, 'test_number'>[]) {
  const max = Math.max(0, ...entries.map(e => e.test_number ?? 0));
  return Array.from({ length: max + 1 }, (_, i) => ({ value: i + 1, label: `Class Test ${i + 1}${i === max ? ' (new)' : ''}` }));
}
export function groupUnlabelled(entries: TestEntry[]) {
  const groups = new Map<string, TestEntry[]>();
  for (const entry of entries.filter(e => e.test_number === null)) {
    const day = new Date(entry.created_at).toLocaleDateString('en-CA');
    const key = `${day}|${entry.total_possible}`;
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  return [...groups].map(([key, rows]) => ({ key, rows }));
}
export function labelConflicts(entries: TestEntry[], labels: { id: string; test_number: number }[]) {
  const changes = new Map(labels.map(l => [l.id, l.test_number]));
  const seen = new Set<string>();
  const conflicts = new Map<number, Set<string>>();
  for (const e of entries) {
    const number = changes.get(e.id) ?? e.test_number;
    if (number === null) continue;
    const key = `${e.student_id}|${number}`;
    if (seen.has(key)) {
      const students = conflicts.get(number) ?? new Set<string>();
      students.add(e.student_id); conflicts.set(number, students);
    }
    seen.add(key);
  }
  return [...conflicts].map(([number, students]) => ({ number, count: students.size }));
}
function csvField(value: string) {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}
export function classTestCsv(students: TestStudent[], entries: TestEntry[], test: number | null, includeMissing: boolean) {
  const selected = entries.filter(e => e.test_number === test);
  const rows = [...students].sort((a, b) => a.name.localeCompare(b.name)).flatMap(student => {
    const entry = selected.find(e => e.student_id === student.id);
    if (!entry && !includeMissing) return [];
    const name = /^[=+\-@]/.test(student.name) ? `'${student.name}` : student.name;
    return [[csvField(name), entry ? String(entry.score) : '', entry ? String(entry.total_possible) : ''].join(',')];
  });
  return { csv: '\uFEFFStudent Name, Score, Total Possible\r\n' + rows.join('\r\n'), count: rows.length };
}
export function classTestFilename(className: string, subjectName: string | null, test: number | null, date: string) {
  const safe = (s: string) => s.replace(/\s+/g, '-').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').replace(/[. ]+$/g, '');
  return ['MarkBook', safe(className), ...(subjectName ? [safe(subjectName)] : []), `ClassTest${test ?? 'Unlabelled'}`, date].join('-') + '.csv';
}