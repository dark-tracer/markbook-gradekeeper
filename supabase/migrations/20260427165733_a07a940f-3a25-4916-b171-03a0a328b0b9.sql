-- Create a private schema for internal helpers that should not be exposed via PostgREST
CREATE SCHEMA IF NOT EXISTS private;

-- Recreate helpers in the private schema
CREATE OR REPLACE FUNCTION private.owns_class(_class_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (SELECT 1 FROM public.classes WHERE id = _class_id AND user_id = auth.uid());
$$;

CREATE OR REPLACE FUNCTION private.owns_student(_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.students s
    JOIN public.classes c ON c.id = s.class_id
    WHERE s.id = _student_id AND c.user_id = auth.uid()
  );
$$;

-- Allow signed-in users to execute (needed because RLS policies execute as the calling role)
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.owns_class(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.owns_student(uuid) TO authenticated;

-- Update all RLS policies to use the private.* helpers

-- class_subjects
DROP POLICY IF EXISTS "view subjects of own class" ON public.class_subjects;
DROP POLICY IF EXISTS "insert subjects of own class" ON public.class_subjects;
DROP POLICY IF EXISTS "update subjects of own class" ON public.class_subjects;
DROP POLICY IF EXISTS "delete subjects of own class" ON public.class_subjects;
CREATE POLICY "view subjects of own class" ON public.class_subjects FOR SELECT USING (private.owns_class(class_id));
CREATE POLICY "insert subjects of own class" ON public.class_subjects FOR INSERT WITH CHECK (private.owns_class(class_id));
CREATE POLICY "update subjects of own class" ON public.class_subjects FOR UPDATE USING (private.owns_class(class_id));
CREATE POLICY "delete subjects of own class" ON public.class_subjects FOR DELETE USING (private.owns_class(class_id));

-- students
DROP POLICY IF EXISTS "view students of own class" ON public.students;
DROP POLICY IF EXISTS "insert students of own class" ON public.students;
DROP POLICY IF EXISTS "update students of own class" ON public.students;
DROP POLICY IF EXISTS "delete students of own class" ON public.students;
CREATE POLICY "view students of own class" ON public.students FOR SELECT USING (private.owns_class(class_id));
CREATE POLICY "insert students of own class" ON public.students FOR INSERT WITH CHECK (private.owns_class(class_id));
CREATE POLICY "update students of own class" ON public.students FOR UPDATE USING (private.owns_class(class_id));
CREATE POLICY "delete students of own class" ON public.students FOR DELETE USING (private.owns_class(class_id));

-- score_entries
DROP POLICY IF EXISTS "view scores of own students" ON public.score_entries;
DROP POLICY IF EXISTS "insert scores of own students" ON public.score_entries;
DROP POLICY IF EXISTS "update scores of own students" ON public.score_entries;
DROP POLICY IF EXISTS "delete scores of own students" ON public.score_entries;
CREATE POLICY "view scores of own students" ON public.score_entries FOR SELECT USING (private.owns_student(student_id));
CREATE POLICY "insert scores of own students" ON public.score_entries FOR INSERT WITH CHECK (private.owns_student(student_id));
CREATE POLICY "update scores of own students" ON public.score_entries FOR UPDATE USING (private.owns_student(student_id));
CREATE POLICY "delete scores of own students" ON public.score_entries FOR DELETE USING (private.owns_student(student_id));

-- exam_scores
DROP POLICY IF EXISTS "view exam of own students" ON public.exam_scores;
DROP POLICY IF EXISTS "insert exam of own students" ON public.exam_scores;
DROP POLICY IF EXISTS "update exam of own students" ON public.exam_scores;
DROP POLICY IF EXISTS "delete exam of own students" ON public.exam_scores;
CREATE POLICY "view exam of own students" ON public.exam_scores FOR SELECT USING (private.owns_student(student_id));
CREATE POLICY "insert exam of own students" ON public.exam_scores FOR INSERT WITH CHECK (private.owns_student(student_id));
CREATE POLICY "update exam of own students" ON public.exam_scores FOR UPDATE USING (private.owns_student(student_id));
CREATE POLICY "delete exam of own students" ON public.exam_scores FOR DELETE USING (private.owns_student(student_id));

-- calculated_results
DROP POLICY IF EXISTS "view results of own students" ON public.calculated_results;
DROP POLICY IF EXISTS "insert results of own students" ON public.calculated_results;
DROP POLICY IF EXISTS "update results of own students" ON public.calculated_results;
DROP POLICY IF EXISTS "delete results of own students" ON public.calculated_results;
CREATE POLICY "view results of own students" ON public.calculated_results FOR SELECT USING (private.owns_student(student_id));
CREATE POLICY "insert results of own students" ON public.calculated_results FOR INSERT WITH CHECK (private.owns_student(student_id));
CREATE POLICY "update results of own students" ON public.calculated_results FOR UPDATE USING (private.owns_student(student_id));
CREATE POLICY "delete results of own students" ON public.calculated_results FOR DELETE USING (private.owns_student(student_id));

-- Drop the now-unused public.* helpers (they are no longer referenced by any policy)
DROP FUNCTION IF EXISTS public.owns_class(uuid);
DROP FUNCTION IF EXISTS public.owns_student(uuid);