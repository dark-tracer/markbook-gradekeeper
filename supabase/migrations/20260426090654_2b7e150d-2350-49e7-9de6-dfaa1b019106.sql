-- Academic terms table
CREATE TABLE public.academic_terms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  term_name TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.academic_terms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "view own terms" ON public.academic_terms
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "insert own terms" ON public.academic_terms
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "update own terms" ON public.academic_terms
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "delete own terms" ON public.academic_terms
  FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX idx_academic_terms_user ON public.academic_terms(user_id);
CREATE UNIQUE INDEX idx_academic_terms_one_active
  ON public.academic_terms(user_id) WHERE is_active = true;

-- Add term_id to classes (nullable)
ALTER TABLE public.classes
  ADD COLUMN term_id UUID REFERENCES public.academic_terms(id) ON DELETE SET NULL;

CREATE INDEX idx_classes_term ON public.classes(term_id);