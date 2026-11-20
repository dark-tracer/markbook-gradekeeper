ALTER TABLE public.classes ADD COLUMN grade_level text, ADD COLUMN stream text;
ALTER TABLE public.settings ADD COLUMN default_lesson_duration integer NOT NULL DEFAULT 60 CHECK (default_lesson_duration BETWEEN 11 AND 1440), ADD COLUMN default_references text, ADD COLUMN school_name text;
CREATE TABLE public.scheme_of_work_uploads (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, subject text NOT NULL, grade_levels text[] NOT NULL, file_path text NOT NULL, file_name text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(id,user_id));
CREATE TABLE public.scheme_of_work_weeks (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), upload_id uuid NOT NULL, user_id uuid NOT NULL, subject text NOT NULL, grade_level text NOT NULL, week_number integer NOT NULL CHECK(week_number>0), topic_number text, strand text NOT NULL, sub_strand text NOT NULL, content_standard text NOT NULL, performance_indicators jsonb NOT NULL, core_competencies text NOT NULL, key_words jsonb, resources jsonb, FOREIGN KEY(upload_id,user_id) REFERENCES public.scheme_of_work_uploads(id,user_id) ON DELETE CASCADE);
CREATE UNIQUE INDEX scheme_week_owner_subject_grade ON public.scheme_of_work_weeks(user_id,lower(subject),lower(grade_level),week_number);
CREATE TABLE public.academic_calendars (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, term_id uuid REFERENCES public.academic_terms(id) ON DELETE SET NULL, academic_year text NOT NULL, term_name text NOT NULL, file_path text NOT NULL, file_name text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(id,user_id));
CREATE TABLE public.calendar_weeks (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), calendar_id uuid NOT NULL, user_id uuid NOT NULL, week_number integer NOT NULL CHECK(week_number>0), start_date date NOT NULL, end_date date NOT NULL CHECK(end_date>=start_date), week_type text NOT NULL CHECK(week_type IN ('Teaching','Assessment','Break','Exam','Event')), label text, FOREIGN KEY(calendar_id,user_id) REFERENCES public.academic_calendars(id,user_id) ON DELETE CASCADE, UNIQUE(calendar_id,week_number,start_date));
CREATE TABLE public.lesson_plans (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, subject text NOT NULL, calendar_id uuid NOT NULL, week_number integer NOT NULL CHECK(week_number>0), week_start date NOT NULL, week_end date NOT NULL CHECK(week_end>=week_start), grades text[] NOT NULL, content jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), FOREIGN KEY(calendar_id,user_id) REFERENCES public.academic_calendars(id,user_id));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.scheme_of_work_uploads, public.scheme_of_work_weeks, public.academic_calendars, public.calendar_weeks, public.lesson_plans TO authenticated;
GRANT ALL ON public.scheme_of_work_uploads, public.scheme_of_work_weeks, public.academic_calendars, public.calendar_weeks, public.lesson_plans TO service_role;
ALTER TABLE public.scheme_of_work_uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scheme_of_work_weeks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_calendars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_weeks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_uploads ON public.scheme_of_work_uploads TO authenticated USING (user_id=(SELECT auth.uid())) WITH CHECK (user_id=(SELECT auth.uid()));
CREATE POLICY own_scheme_weeks ON public.scheme_of_work_weeks TO authenticated USING (user_id=(SELECT auth.uid())) WITH CHECK (user_id=(SELECT auth.uid()));
CREATE POLICY own_calendars ON public.academic_calendars TO authenticated USING (user_id=(SELECT auth.uid())) WITH CHECK (user_id=(SELECT auth.uid()) AND (term_id IS NULL OR EXISTS(SELECT 1 FROM public.academic_terms t WHERE t.id=term_id AND t.user_id=(SELECT auth.uid()))));
CREATE POLICY own_calendar_weeks ON public.calendar_weeks TO authenticated USING (user_id=(SELECT auth.uid())) WITH CHECK (user_id=(SELECT auth.uid()));
CREATE POLICY own_lesson_plans ON public.lesson_plans TO authenticated USING (user_id=(SELECT auth.uid())) WITH CHECK (user_id=(SELECT auth.uid()));
CREATE TRIGGER lesson_plan_updated BEFORE UPDATE ON public.lesson_plans FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE POLICY own_planner_files ON storage.objects TO authenticated USING (bucket_id='lesson-planner' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text) WITH CHECK (bucket_id='lesson-planner' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text);
CREATE TABLE public.lesson_ai_usage (user_id uuid NOT NULL, day date NOT NULL, actions integer NOT NULL CHECK(actions BETWEEN 1 AND 20), PRIMARY KEY(user_id,day));
GRANT ALL ON public.lesson_ai_usage TO service_role;
ALTER TABLE public.lesson_ai_usage ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.consume_lesson_ai_action() RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
  WITH reserved AS (INSERT INTO public.lesson_ai_usage AS u (user_id,day,actions)
    SELECT auth.uid(), (now() AT TIME ZONE 'UTC')::date, 1 WHERE auth.uid() IS NOT NULL
    ON CONFLICT (user_id,day) DO UPDATE SET actions=u.actions+1 WHERE u.actions<20 RETURNING actions)
  SELECT EXISTS(SELECT 1 FROM reserved);
$$;
REVOKE ALL ON FUNCTION public.consume_lesson_ai_action() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_lesson_ai_action() TO authenticated;
CREATE FUNCTION public.save_lesson_source(_kind text,_path text,_name text,_details jsonb,_rows jsonb,_replace boolean DEFAULT false) RETURNS text[] LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); source_id uuid; term_key uuid; subject_name text; levels text[]; old_paths text[]:=ARRAY[]::text[];
BEGIN
 IF uid IS NULL OR split_part(_path,'/',1)<>uid::text OR jsonb_array_length(_rows)=0 THEN RAISE EXCEPTION 'Invalid source'; END IF;
 IF _kind='scheme' THEN
   subject_name:=btrim(_details->>'subject');
   PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text||lower(subject_name),0));
   SELECT ARRAY(SELECT jsonb_array_elements_text(_details->'grades')) INTO levels;
   IF EXISTS(SELECT 1 FROM public.scheme_of_work_weeks w WHERE w.user_id=uid AND lower(w.subject)=lower(subject_name) AND lower(w.grade_level) IN (SELECT lower(unnest(levels)))) AND NOT _replace THEN RAISE EXCEPTION 'Replacement confirmation required'; END IF;
   DELETE FROM public.scheme_of_work_weeks w WHERE w.user_id=uid AND lower(w.subject)=lower(subject_name) AND lower(w.grade_level) IN (SELECT lower(unnest(levels)));
   UPDATE public.scheme_of_work_uploads u SET grade_levels=ARRAY(SELECT DISTINCT w.grade_level FROM public.scheme_of_work_weeks w WHERE w.upload_id=u.id) WHERE u.user_id=uid AND lower(u.subject)=lower(subject_name);
   WITH removed AS (DELETE FROM public.scheme_of_work_uploads u WHERE u.user_id=uid AND lower(u.subject)=lower(subject_name) AND cardinality(u.grade_levels)=0 RETURNING file_path) SELECT COALESCE(array_agg(file_path),ARRAY[]::text[]) INTO old_paths FROM removed;
   INSERT INTO public.scheme_of_work_uploads(user_id,subject,grade_levels,file_path,file_name) VALUES(uid,subject_name,levels,_path,_name) RETURNING id INTO source_id;
   INSERT INTO public.scheme_of_work_weeks(upload_id,user_id,subject,grade_level,week_number,topic_number,strand,sub_strand,content_standard,performance_indicators,core_competencies,key_words,resources)
   SELECT source_id,uid,subject_name,r.grade_level,r.week_number,r.topic_number,r.strand,r.sub_strand,r.content_standard,r.performance_indicators,r.core_competencies,r.key_words,r.resources
   FROM jsonb_to_recordset(_rows) AS r(grade_level text,week_number integer,topic_number text,strand text,sub_strand text,content_standard text,performance_indicators jsonb,core_competencies text,key_words jsonb,resources jsonb)
   WHERE r.grade_level=ANY(levels);
 ELSIF _kind='calendar' THEN
   term_key:=NULLIF(_details->>'term_id','')::uuid;
   IF term_key IS NULL THEN
     INSERT INTO public.academic_terms(user_id,term_name,academic_year) VALUES(uid,_details->>'term_name',_details->>'academic_year') RETURNING id INTO term_key;
   END IF;
   INSERT INTO public.academic_calendars(user_id,term_id,academic_year,term_name,file_path,file_name) VALUES(uid,term_key,_details->>'academic_year',_details->>'term_name',_path,_name) RETURNING id INTO source_id;
   INSERT INTO public.calendar_weeks(calendar_id,user_id,week_number,start_date,end_date,week_type,label)
   SELECT source_id,uid,r.week_number,r.start_date,r.end_date,r.week_type,r.label FROM jsonb_to_recordset(_rows) AS r(week_number integer,start_date date,end_date date,week_type text,label text);
 ELSE RAISE EXCEPTION 'Invalid source'; END IF;
 RETURN old_paths;
END $$;
REVOKE ALL ON FUNCTION public.save_lesson_source(text,text,text,jsonb,jsonb,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_lesson_source(text,text,text,jsonb,jsonb,boolean) TO authenticated;