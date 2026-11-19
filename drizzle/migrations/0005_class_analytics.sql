ALTER TABLE public.classes ADD COLUMN is_archived boolean NOT NULL DEFAULT false;
ALTER TABLE public.settings ADD COLUMN minimum_passing_score numeric CHECK (minimum_passing_score BETWEEN 0 AND 100);

CREATE FUNCTION public.class_analytics(_term_id uuid, _include_archived boolean DEFAULT false, _subject text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  WITH owned_classes AS MATERIALIZED (
    SELECT c.id, c.name, c.is_archived
    FROM public.classes c
    WHERE c.user_id = (SELECT auth.uid()) AND c.term_id = _term_id
      AND (_include_archived OR NOT c.is_archived)
  ), subjects AS MATERIALIZED (
    SELECT cs.id, cs.class_id, cleaned.label, lower(cleaned.label) AS key
    FROM public.class_subjects cs JOIN owned_classes c ON c.id = cs.class_id
    CROSS JOIN LATERAL (SELECT btrim(regexp_replace(cs.subject_name, '[[:space:]]+', ' ', 'g')) AS label) cleaned
  ), subject_options AS (
    SELECT key, min(label) AS label FROM subjects WHERE key <> '' GROUP BY key
  ), preference AS (
    SELECT p.role = 'class_teacher' AS by_subject, s.minimum_passing_score
    FROM public.profiles p LEFT JOIN public.settings s ON s.user_id = p.user_id
    WHERE p.user_id = (SELECT auth.uid())
  ), scope AS (
    SELECT by_subject, minimum_passing_score,
      CASE WHEN by_subject THEN COALESCE(
        (SELECT key FROM subject_options WHERE key = _subject),
        (SELECT key FROM subject_options ORDER BY key LIMIT 1)
      ) END AS subject_key
    FROM preference
  ), eligible AS (
    SELECT c.* FROM owned_classes c CROSS JOIN scope sc
    WHERE NOT sc.by_subject OR EXISTS (SELECT 1 FROM subjects su WHERE su.class_id = c.id AND su.key = sc.subject_key)
  ), figures AS (
    SELECT c.id, c.name, c.is_archived, count(st.id) AS students, count(g.final_grade) AS graded,
           avg(g.final_grade) AS average, max(g.final_grade) AS highest, min(g.final_grade) AS lowest
    FROM eligible c CROSS JOIN scope sc
    LEFT JOIN public.students st ON st.class_id = c.id
    LEFT JOIN LATERAL (
      SELECT cr.final_grade FROM public.calculated_results cr
      WHERE cr.student_id = st.id AND cr.final_grade IS NOT NULL AND NOT cr.is_outdated
        AND ((NOT sc.by_subject AND cr.subject_id IS NULL) OR
             (sc.by_subject AND EXISTS (SELECT 1 FROM subjects su WHERE su.id = cr.subject_id AND su.class_id = c.id AND su.key = sc.subject_key)))
      ORDER BY cr.calculated_at DESC, cr.id DESC LIMIT 1
    ) g ON true
    GROUP BY c.id, c.name, c.is_archived
  )
  SELECT jsonb_build_object(
    'classCount', (SELECT count(*) FROM owned_classes),
    'subject', (SELECT subject_key FROM scope),
    'passingScore', (SELECT minimum_passing_score FROM scope),
    'subjects', CASE WHEN (SELECT by_subject FROM scope) THEN
      COALESCE((SELECT jsonb_agg(to_jsonb(so) ORDER BY so.key) FROM subject_options so), '[]'::jsonb) ELSE '[]'::jsonb END,
    'classes', COALESCE((SELECT jsonb_agg(to_jsonb(f) ORDER BY f.name, f.id) FROM figures f), '[]'::jsonb)
  );
$$;
REVOKE ALL ON FUNCTION public.class_analytics(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.class_analytics(uuid, boolean, text) TO authenticated;