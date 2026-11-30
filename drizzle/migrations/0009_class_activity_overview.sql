CREATE INDEX IF NOT EXISTS score_entries_student_cat_subject_idx ON public.score_entries (student_id, category, subject_id);

CREATE OR REPLACE FUNCTION public.activity_student_counts(_term uuid, _subject text, _include_archived boolean, _class_teacher boolean)
RETURNS TABLE(class_id uuid, class_name text, subject_id uuid, subject_name text, student_id uuid, student_name text,
  hw int, cw int, ct int, hw_last timestamptz, cw_last timestamptz, ct_last timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH cls AS (
    SELECT c.id, c.name FROM classes c
    WHERE c.user_id = auth.uid() AND c.term_id = _term AND (_include_archived OR NOT c.is_archived)
  ), grp AS (
    SELECT cls.id AS class_id, cls.name AS class_name, NULL::uuid AS subject_id, NULL::text AS subject_name
    FROM cls WHERE NOT _class_teacher
    UNION ALL
    SELECT cls.id, cls.name, cs.id, cs.subject_name FROM cls JOIN class_subjects cs ON cs.class_id = cls.id
    WHERE _class_teacher AND (_subject IS NULL OR lower(regexp_replace(trim(cs.subject_name), '\s+', ' ', 'g')) = lower(regexp_replace(trim(_subject), '\s+', ' ', 'g')))
    UNION ALL
    SELECT cls.id, cls.name, NULL, 'No subject' FROM cls
    WHERE _class_teacher AND _subject IS NULL AND EXISTS (
      SELECT 1 FROM score_entries se JOIN students s ON s.id = se.student_id
      WHERE s.class_id = cls.id AND se.subject_id IS NULL AND se.category IN ('homework','classwork','class_test'))
  )
  SELECT g.class_id, g.class_name, g.subject_id, g.subject_name, s.id, s.name,
    count(se.id) FILTER (WHERE se.category = 'homework')::int,
    count(se.id) FILTER (WHERE se.category = 'classwork')::int,
    count(se.id) FILTER (WHERE se.category = 'class_test')::int,
    max(se.created_at) FILTER (WHERE se.category = 'homework'),
    max(se.created_at) FILTER (WHERE se.category = 'classwork'),
    max(se.created_at) FILTER (WHERE se.category = 'class_test')
  FROM grp g JOIN students s ON s.class_id = g.class_id
  LEFT JOIN score_entries se ON se.student_id = s.id AND se.subject_id IS NOT DISTINCT FROM g.subject_id
    AND se.category IN ('homework','classwork','class_test')
  GROUP BY g.class_id, g.class_name, g.subject_id, g.subject_name, s.id, s.name
$$;

CREATE OR REPLACE FUNCTION public.class_activity_overview(_term uuid, _subject text DEFAULT NULL, _include_archived boolean DEFAULT false, _class_teacher boolean DEFAULT false)
RETURNS TABLE(class_id uuid, class_name text, subject_id uuid, subject_name text, student_count int,
  homework_given int, classwork_given int, class_test_given int,
  homework_last timestamptz, classwork_last timestamptz, class_test_last timestamptz,
  students_behind int, has_subject_entries boolean)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH sc AS (SELECT * FROM activity_student_counts(_term, _subject, _include_archived, _class_teacher)),
  g AS (
    SELECT sc.class_id, sc.class_name, sc.subject_id, sc.subject_name, count(*)::int AS n,
      max(hw)::int AS hwg, max(cw)::int AS cwg, max(ct)::int AS ctg,
      max(hw_last) AS hwl, max(cw_last) AS cwl, max(ct_last) AS ctl
    FROM sc GROUP BY 1,2,3,4
  ), c AS (
    SELECT c.id, c.name FROM classes c
    WHERE c.user_id = auth.uid() AND c.term_id = _term AND (_include_archived OR NOT c.is_archived)
  )
  SELECT g.class_id, g.class_name, g.subject_id, g.subject_name, g.n, g.hwg, g.cwg, g.ctg, g.hwl, g.cwl, g.ctl,
    (SELECT count(*)::int FROM sc WHERE sc.class_id = g.class_id AND sc.subject_id IS NOT DISTINCT FROM g.subject_id
       AND (sc.hw < g.hwg OR sc.cw < g.cwg OR sc.ct < g.ctg)),
    false
  FROM g
  UNION ALL
  -- classes with no students or (class teacher) no subjects still appear as an empty group
  SELECT c.id, c.name, NULL, CASE WHEN _class_teacher THEN 'No subjects yet' END, 0, 0, 0, 0, NULL, NULL, NULL, 0, false
  FROM c WHERE NOT EXISTS (SELECT 1 FROM g WHERE g.class_id = c.id)
    AND (NOT _class_teacher OR (_subject IS NULL AND NOT EXISTS (SELECT 1 FROM class_subjects cs WHERE cs.class_id = c.id)))
  UNION ALL
  SELECT NULL, NULL, NULL, NULL, 0, 0, 0, 0, NULL, NULL, NULL, 0, true
  WHERE NOT _class_teacher AND EXISTS (
    SELECT 1 FROM c JOIN students s ON s.class_id = c.id JOIN score_entries se ON se.student_id = s.id
    WHERE se.subject_id IS NOT NULL AND se.category IN ('homework','classwork','class_test'))
$$;

CREATE OR REPLACE FUNCTION public.students_behind(_term uuid, _subject text DEFAULT NULL, _include_archived boolean DEFAULT false,
  _class_teacher boolean DEFAULT false, _class uuid DEFAULT NULL, _group_subject uuid DEFAULT NULL, _filter_group boolean DEFAULT false,
  _category text DEFAULT 'all', _search text DEFAULT '', _sort text DEFAULT 'missing', _limit int DEFAULT 10, _offset int DEFAULT 0)
RETURNS TABLE(student_id uuid, student_name text, class_id uuid, class_name text, subject_id uuid, subject_name text,
  homework_count int, classwork_count int, class_test_count int,
  homework_given int, classwork_given int, class_test_given int,
  homework_short int, classwork_short int, class_test_short int, total_missing int, total_rows bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH sc AS (SELECT * FROM activity_student_counts(_term, _subject, _include_archived, _class_teacher)),
  g AS (SELECT sc.class_id, sc.subject_id, max(hw) hwg, max(cw) cwg, max(ct) ctg FROM sc GROUP BY 1,2),
  r AS (
    SELECT sc.*, g.hwg, g.cwg, g.ctg,
      greatest(g.hwg - sc.hw, 0)::int hs, greatest(g.cwg - sc.cw, 0)::int cs, greatest(g.ctg - sc.ct, 0)::int ts
    FROM sc JOIN g ON g.class_id = sc.class_id AND g.subject_id IS NOT DISTINCT FROM sc.subject_id
  ), f AS (
    SELECT r.*, (hs + cs + ts) tm,
      CASE _category WHEN 'homework' THEN hs WHEN 'classwork' THEN cs WHEN 'class_test' THEN ts ELSE hs + cs + ts END cat_short
    FROM r
    WHERE (hs + cs + ts) > 0
      AND (_category = 'all' OR (_category = 'homework' AND hs > 0) OR (_category = 'classwork' AND cs > 0) OR (_category = 'class_test' AND ts > 0))
      AND (NOT _filter_group OR (r.class_id = _class AND r.subject_id IS NOT DISTINCT FROM _group_subject))
      AND (_filter_group OR _class IS NULL OR r.class_id = _class)
      AND (coalesce(_search, '') = '' OR r.student_name ILIKE '%' || _search || '%')
  )
  SELECT f.student_id, f.student_name, f.class_id, f.class_name, f.subject_id, f.subject_name,
    f.hw, f.cw, f.ct, f.hwg, f.cwg, f.ctg, f.hs, f.cs, f.ts, f.tm::int, count(*) OVER ()
  FROM f
  ORDER BY
    CASE WHEN _sort = 'missing' THEN f.cat_short END DESC NULLS LAST,
    CASE WHEN _sort = 'class' THEN f.class_name END ASC,
    CASE WHEN _sort = 'class' THEN f.subject_name END ASC,
    lower(f.student_name) ASC
  LIMIT greatest(_limit, 0) OFFSET greatest(_offset, 0)
$$;

GRANT EXECUTE ON FUNCTION public.activity_student_counts(uuid, text, boolean, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.class_activity_overview(uuid, text, boolean, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.students_behind(uuid, text, boolean, boolean, uuid, uuid, boolean, text, text, text, int, int) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.activity_student_counts(uuid, text, boolean, boolean) FROM anon;
REVOKE EXECUTE ON FUNCTION public.class_activity_overview(uuid, text, boolean, boolean) FROM anon;
REVOKE EXECUTE ON FUNCTION public.students_behind(uuid, text, boolean, boolean, uuid, uuid, boolean, text, text, text, int, int) FROM anon;