
ALTER TABLE public.calculated_results
  ADD COLUMN IF NOT EXISTS best_classwork_entry_id uuid REFERENCES public.score_entries(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS best_classtest_entry_id uuid REFERENCES public.score_entries(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS best_homework_entry_id  uuid REFERENCES public.score_entries(id) ON DELETE SET NULL;

ALTER TABLE public.calculated_results
  ALTER COLUMN exam_converted DROP NOT NULL,
  ALTER COLUMN final_grade DROP NOT NULL;
