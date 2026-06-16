CREATE TABLE public.midterm_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  subject_id uuid REFERENCES public.class_subjects(id) ON DELETE CASCADE,
  section_a numeric NOT NULL DEFAULT 0 CHECK (section_a >= 0 AND section_a <= 40),
  section_b numeric NOT NULL DEFAULT 0 CHECK (section_b >= 0 AND section_b <= 60),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.midterm_scores TO authenticated;
GRANT ALL ON public.midterm_scores TO service_role;

ALTER TABLE public.midterm_scores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "view midterm of own students" ON public.midterm_scores FOR SELECT USING (private.owns_student(student_id));
CREATE POLICY "insert midterm of own students" ON public.midterm_scores FOR INSERT WITH CHECK (private.owns_student(student_id));
CREATE POLICY "update midterm of own students" ON public.midterm_scores FOR UPDATE USING (private.owns_student(student_id));
CREATE POLICY "delete midterm of own students" ON public.midterm_scores FOR DELETE USING (private.owns_student(student_id));

CREATE INDEX idx_midterm_scores_student ON public.midterm_scores(student_id);
CREATE UNIQUE INDEX idx_midterm_unique_no_subject ON public.midterm_scores(student_id) WHERE subject_id IS NULL;
CREATE UNIQUE INDEX idx_midterm_unique_with_subject ON public.midterm_scores(student_id, subject_id) WHERE subject_id IS NOT NULL;

CREATE TRIGGER trg_midterm_scores_updated BEFORE UPDATE ON public.midterm_scores
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();