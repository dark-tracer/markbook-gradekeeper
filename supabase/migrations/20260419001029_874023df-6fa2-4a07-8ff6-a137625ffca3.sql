-- Roles enum
CREATE TYPE public.app_role AS ENUM ('class_teacher', 'subject_teacher');

-- Score category enum
CREATE TYPE public.score_category AS ENUM ('classwork', 'class_test', 'homework');

-- Updated_at trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============ PROFILES ============
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role public.app_role NOT NULL,
  subject_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "view own profile" ON public.profiles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "delete own profile" ON public.profiles FOR DELETE USING (auth.uid() = user_id);
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Security-definer helper to look up role without RLS recursion
CREATE OR REPLACE FUNCTION public.get_user_role(_user_id UUID)
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE user_id = _user_id LIMIT 1;
$$;

-- ============ CLASSES ============
CREATE TABLE public.classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0 AND length(name) <= 60),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "view own classes" ON public.classes FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "insert own classes" ON public.classes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "update own classes" ON public.classes FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "delete own classes" ON public.classes FOR DELETE USING (auth.uid() = user_id);
CREATE TRIGGER trg_classes_updated BEFORE UPDATE ON public.classes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Helper to check class ownership
CREATE OR REPLACE FUNCTION public.owns_class(_class_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.classes WHERE id = _class_id AND user_id = auth.uid());
$$;

-- ============ STUDENTS ============
CREATE TABLE public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0 AND length(name) <= 60),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
CREATE POLICY "view students of own class" ON public.students FOR SELECT USING (public.owns_class(class_id));
CREATE POLICY "insert students of own class" ON public.students FOR INSERT WITH CHECK (public.owns_class(class_id));
CREATE POLICY "update students of own class" ON public.students FOR UPDATE USING (public.owns_class(class_id));
CREATE POLICY "delete students of own class" ON public.students FOR DELETE USING (public.owns_class(class_id));
CREATE TRIGGER trg_students_updated BEFORE UPDATE ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX idx_students_class ON public.students(class_id);

-- Helper to check student ownership (by joining to its class)
CREATE OR REPLACE FUNCTION public.owns_student(_student_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.students s
    JOIN public.classes c ON c.id = s.class_id
    WHERE s.id = _student_id AND c.user_id = auth.uid()
  );
$$;

-- ============ CLASS SUBJECTS ============
CREATE TABLE public.class_subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  subject_name TEXT NOT NULL CHECK (length(trim(subject_name)) > 0 AND length(subject_name) <= 60),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.class_subjects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "view subjects of own class" ON public.class_subjects FOR SELECT USING (public.owns_class(class_id));
CREATE POLICY "insert subjects of own class" ON public.class_subjects FOR INSERT WITH CHECK (public.owns_class(class_id));
CREATE POLICY "update subjects of own class" ON public.class_subjects FOR UPDATE USING (public.owns_class(class_id));
CREATE POLICY "delete subjects of own class" ON public.class_subjects FOR DELETE USING (public.owns_class(class_id));
CREATE TRIGGER trg_class_subjects_updated BEFORE UPDATE ON public.class_subjects
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX idx_class_subjects_class ON public.class_subjects(class_id);

-- ============ SCORE ENTRIES ============
CREATE TABLE public.score_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.class_subjects(id) ON DELETE CASCADE,
  category public.score_category NOT NULL,
  score NUMERIC NOT NULL CHECK (score >= 0),
  total_possible NUMERIC NOT NULL CHECK (total_possible > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.score_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "view scores of own students" ON public.score_entries FOR SELECT USING (public.owns_student(student_id));
CREATE POLICY "insert scores of own students" ON public.score_entries FOR INSERT WITH CHECK (public.owns_student(student_id));
CREATE POLICY "update scores of own students" ON public.score_entries FOR UPDATE USING (public.owns_student(student_id));
CREATE POLICY "delete scores of own students" ON public.score_entries FOR DELETE USING (public.owns_student(student_id));
CREATE INDEX idx_score_entries_student ON public.score_entries(student_id);
CREATE INDEX idx_score_entries_subject ON public.score_entries(subject_id);

-- ============ EXAM SCORES ============
CREATE TABLE public.exam_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.class_subjects(id) ON DELETE CASCADE,
  score NUMERIC NOT NULL CHECK (score >= 0 AND score <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.exam_scores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "view exam of own students" ON public.exam_scores FOR SELECT USING (public.owns_student(student_id));
CREATE POLICY "insert exam of own students" ON public.exam_scores FOR INSERT WITH CHECK (public.owns_student(student_id));
CREATE POLICY "update exam of own students" ON public.exam_scores FOR UPDATE USING (public.owns_student(student_id));
CREATE POLICY "delete exam of own students" ON public.exam_scores FOR DELETE USING (public.owns_student(student_id));
CREATE TRIGGER trg_exam_scores_updated BEFORE UPDATE ON public.exam_scores
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX idx_exam_scores_student ON public.exam_scores(student_id);

-- ============ CALCULATED RESULTS ============
CREATE TABLE public.calculated_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.class_subjects(id) ON DELETE CASCADE,
  classwork_converted NUMERIC NOT NULL DEFAULT 0,
  classtest_converted NUMERIC NOT NULL DEFAULT 0,
  homework_converted NUMERIC NOT NULL DEFAULT 0,
  ca_total NUMERIC NOT NULL DEFAULT 0,
  ca_converted NUMERIC NOT NULL DEFAULT 0,
  exam_converted NUMERIC NOT NULL DEFAULT 0,
  final_grade NUMERIC NOT NULL DEFAULT 0,
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.calculated_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY "view results of own students" ON public.calculated_results FOR SELECT USING (public.owns_student(student_id));
CREATE POLICY "insert results of own students" ON public.calculated_results FOR INSERT WITH CHECK (public.owns_student(student_id));
CREATE POLICY "update results of own students" ON public.calculated_results FOR UPDATE USING (public.owns_student(student_id));
CREATE POLICY "delete results of own students" ON public.calculated_results FOR DELETE USING (public.owns_student(student_id));
CREATE INDEX idx_calculated_results_student ON public.calculated_results(student_id);
CREATE INDEX idx_calculated_results_subject ON public.calculated_results(subject_id);
-- Unique per student per subject (NULL subject treated as a single bucket via partial index)
CREATE UNIQUE INDEX idx_calc_unique_with_subject ON public.calculated_results(student_id, subject_id) WHERE subject_id IS NOT NULL;
CREATE UNIQUE INDEX idx_calc_unique_no_subject ON public.calculated_results(student_id) WHERE subject_id IS NULL;

-- ============ SETTINGS ============
CREATE TABLE public.settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  classwork_weight NUMERIC NOT NULL DEFAULT 40,
  classtest_weight NUMERIC NOT NULL DEFAULT 40,
  homework_weight NUMERIC NOT NULL DEFAULT 20,
  ca_percentage NUMERIC NOT NULL DEFAULT 30,
  exam_percentage NUMERIC NOT NULL DEFAULT 70,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "view own settings" ON public.settings FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "insert own settings" ON public.settings FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "update own settings" ON public.settings FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "delete own settings" ON public.settings FOR DELETE USING (auth.uid() = user_id);
CREATE TRIGGER trg_settings_updated BEFORE UPDATE ON public.settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ ONBOARDING ============
CREATE TABLE public.onboarding_completed (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.onboarding_completed ENABLE ROW LEVEL SECURITY;
CREATE POLICY "view own onboarding" ON public.onboarding_completed FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "insert own onboarding" ON public.onboarding_completed FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "delete own onboarding" ON public.onboarding_completed FOR DELETE USING (auth.uid() = user_id);
