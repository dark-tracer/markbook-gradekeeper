ALTER TABLE public.calculated_results ADD COLUMN IF NOT EXISTS is_outdated boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.reset_classwork_homework(_class_id uuid, _subject_id uuid, _categories text[])
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  _deleted integer;
BEGIN
  IF NOT private.owns_class(_class_id) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  IF _categories IS NULL OR array_length(_categories, 1) IS NULL
     OR NOT (_categories <@ ARRAY['classwork','homework']) THEN
    RAISE EXCEPTION 'Invalid categories';
  END IF;

  WITH d AS (
    DELETE FROM public.score_entries se
    USING public.students s
    WHERE se.student_id = s.id AND s.class_id = _class_id
      AND se.category::text = ANY(_categories)
      AND se.subject_id IS NOT DISTINCT FROM _subject_id
    RETURNING se.id
  ) SELECT count(*) INTO _deleted FROM d;

  UPDATE public.calculated_results cr SET
    is_outdated = true,
    best_classwork_entry_id = CASE WHEN 'classwork' = ANY(_categories) THEN NULL ELSE cr.best_classwork_entry_id END,
    best_homework_entry_id = CASE WHEN 'homework' = ANY(_categories) THEN NULL ELSE cr.best_homework_entry_id END
  FROM public.students s
  WHERE cr.student_id = s.id AND s.class_id = _class_id
    AND cr.subject_id IS NOT DISTINCT FROM _subject_id;

  RETURN _deleted;
END;
$$;

GRANT EXECUTE ON FUNCTION public.reset_classwork_homework(uuid, uuid, text[]) TO authenticated;