CREATE OR REPLACE FUNCTION public.save_class_test_scores(_subject_id uuid, _test_number integer, _rows jsonb, _mode text DEFAULT 'check') RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ DECLARE r jsonb; oldrow public.score_entries; conflicts jsonb := '[]'::jsonb; saved integer := 0; BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authorized'; END IF;
IF _test_number IS NULL OR _test_number < 1 THEN RAISE EXCEPTION 'Select which class test this is.'; END IF;
IF _mode NOT IN ('check','replace','skip') THEN RAISE EXCEPTION 'Invalid conflict choice'; END IF;
FOR r IN SELECT value FROM jsonb_array_elements(_rows) ORDER BY value->>'student_id' LOOP
IF NOT EXISTS(SELECT 1 FROM public.students WHERE id=(r->>'student_id')::uuid) THEN RAISE EXCEPTION 'Not authorized'; END IF;
IF _subject_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.students s JOIN public.class_subjects cs ON cs.class_id=s.class_id WHERE s.id=(r->>'student_id')::uuid AND cs.id=_subject_id) THEN RAISE EXCEPTION 'Invalid subject'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended((r->>'student_id') || COALESCE(_subject_id::text,'') || _test_number::text,0));
SELECT * INTO oldrow FROM public.score_entries WHERE student_id=(r->>'student_id')::uuid AND subject_id IS NOT DISTINCT FROM _subject_id AND category='class_test' AND test_number=_test_number;
IF FOUND THEN conflicts := conflicts || jsonb_build_array(jsonb_build_object('student_id',oldrow.student_id,'score',oldrow.score,'total_possible',oldrow.total_possible)); END IF;
END LOOP;
IF _mode='check' AND jsonb_array_length(conflicts)>0 THEN RETURN jsonb_build_object('conflicts',conflicts,'saved',0); END IF;
FOR r IN SELECT value FROM jsonb_array_elements(_rows) LOOP
IF r->>'score' IS NULL OR r->>'total_possible' IS NULL OR (r->>'score')::numeric < 0 OR (r->>'total_possible')::numeric <= 0 OR (r->>'score')::numeric > (r->>'total_possible')::numeric THEN RAISE EXCEPTION 'Invalid score'; END IF;
SELECT * INTO oldrow FROM public.score_entries WHERE student_id=(r->>'student_id')::uuid AND subject_id IS NOT DISTINCT FROM _subject_id AND category='class_test' AND test_number=_test_number;
IF FOUND THEN IF _mode='skip' THEN CONTINUE; END IF; UPDATE public.score_entries SET score=(r->>'score')::numeric,total_possible=(r->>'total_possible')::numeric WHERE id=oldrow.id;
ELSE INSERT INTO public.score_entries(student_id,subject_id,category,score,total_possible,test_number) VALUES((r->>'student_id')::uuid,_subject_id,'class_test',(r->>'score')::numeric,(r->>'total_possible')::numeric,_test_number); END IF;
saved:=saved+1; END LOOP;
RETURN jsonb_build_object('conflicts','[]'::jsonb,'saved',saved); END $$;