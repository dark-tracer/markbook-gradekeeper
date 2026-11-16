import { supabase } from '@/integrations/supabase/client';
import type { TestEntry } from './classTests';
export async function loadClassTests(classId: string, subjectId: string | null) {
  const { data: students, error: studentError } = await supabase.from('students').select('id').eq('class_id', classId);
  if (studentError) throw studentError;
  if (!students?.length) return [];
  let q = supabase.from('score_entries').select('*').in('student_id', students.map(s => s.id)).eq('category', 'class_test').order('created_at');
  q = subjectId ? q.eq('subject_id', subjectId) : q.is('subject_id', null);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as TestEntry[];
}
export type TestConflict = { student_id: string; score: number; total_possible: number };
export async function saveTestScores(subjectId: string | null, test: number, rows: {student_id: string; score: number; total_possible: number}[], mode: 'check' | 'replace' | 'skip' = 'check') {
  const { data, error } = await supabase.rpc('save_class_test_scores', { _subject_id: subjectId as string, _test_number: test, _rows: rows, _mode: mode });
  if (error) throw error;
  return data as unknown as { conflicts: TestConflict[]; saved: number };
}