ALTER TABLE public.score_entries ADD COLUMN test_number integer;
ALTER TABLE public.score_entries ADD CONSTRAINT score_entries_test_number_valid CHECK (test_number IS NULL OR (category = 'class_test' AND test_number >= 1));
CREATE UNIQUE INDEX score_entries_student_test_unique ON public.score_entries (student_id, COALESCE(subject_id, '00000000-0000-0000-0000-000000000000'::uuid), test_number) WHERE category = 'class_test' AND test_number IS NOT NULL;
CREATE TABLE public.score_history (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), entry_id uuid NOT NULL, student_id uuid NOT NULL, subject_id uuid, category public.score_category NOT NULL, score numeric NOT NULL, total_possible numeric NOT NULL, test_number integer, replaced_at timestamptz NOT NULL DEFAULT now(), replaced_by uuid NOT NULL DEFAULT auth.uid());
GRANT SELECT ON public.score_history TO authenticated;
GRANT ALL ON public.score_history TO service_role;
ALTER TABLE public.score_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read own score history" ON public.score_history FOR SELECT TO authenticated USING (private.owns_student(student_id));
CREATE FUNCTION public.audit_score_replacement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ BEGIN IF OLD.score IS DISTINCT FROM NEW.score OR OLD.total_possible IS DISTINCT FROM NEW.total_possible THEN INSERT INTO public.score_history(entry_id,student_id,subject_id,category,score,total_possible,test_number) VALUES(OLD.id,OLD.student_id,OLD.subject_id,OLD.category,OLD.score,OLD.total_possible,OLD.test_number); END IF; RETURN NEW; END $$;
CREATE TRIGGER audit_score_replacement BEFORE UPDATE ON public.score_entries FOR EACH ROW EXECUTE FUNCTION public.audit_score_replacement();
CREATE FUNCTION public.save_class_test_scores(_subject_id uuid, _test_number integer, _rows jsonb, _mode text DEFAULT 'check') RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$ DECLARE r jsonb; oldrow public.score_entries; conflicts jsonb := '[]'::jsonb; saved integer := 0; BEGIN
IF _test_number IS NULL OR _test_number < 1 THEN RAISE EXCEPTION 'Select which class test this is.'; END IF;
IF _mode NOT IN ('check','replace','skip') THEN RAISE EXCEPTION 'Invalid conflict choice'; END IF;
FOR r IN SELECT value FROM jsonb_array_elements(_rows) LOOP
IF NOT private.owns_student((r->>'student_id')::uuid) THEN RAISE EXCEPTION 'Not authorized'; END IF;
IF _subject_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.students s JOIN public.class_subjects cs ON cs.class_id=s.class_id WHERE s.id=(r->>'student_id')::uuid AND cs.id=_subject_id) THEN RAISE EXCEPTION 'Invalid subject'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended((r->>'student_id') || COALESCE(_subject_id::text,'') || _test_number::text,0));
SELECT * INTO oldrow FROM public.score_entries WHERE student_id=(r->>'student_id')::uuid AND subject_id IS NOT DISTINCT FROM _subject_id AND category='class_test' AND test_number=_test_number;
IF FOUND THEN conflicts := conflicts || jsonb_build_array(jsonb_build_object('student_id',oldrow.student_id,'score',oldrow.score,'total_possible',oldrow.total_possible)); END IF;
END LOOP;
IF _mode='check' AND jsonb_array_length(conflicts)>0 THEN RETURN jsonb_build_object('conflicts',conflicts,'saved',0); END IF;
FOR r IN SELECT value FROM jsonb_array_elements(_rows) LOOP
IF (r->>'score')::numeric < 0 OR (r->>'total_possible')::numeric <= 0 OR (r->>'score')::numeric > (r->>'total_possible')::numeric THEN RAISE EXCEPTION 'Invalid score'; END IF;
SELECT * INTO oldrow FROM public.score_entries WHERE student_id=(r->>'student_id')::uuid AND subject_id IS NOT DISTINCT FROM _subject_id AND category='class_test' AND test_number=_test_number;
IF FOUND THEN
IF _mode='skip' THEN CONTINUE; END IF;
UPDATE public.score_entries SET score=(r->>'score')::numeric,total_possible=(r->>'total_possible')::numeric WHERE id=oldrow.id;
ELSE INSERT INTO public.score_entries(student_id,subject_id,category,score,total_possible,test_number) VALUES((r->>'student_id')::uuid,_subject_id,'class_test',(r->>'score')::numeric,(r->>'total_possible')::numeric,_test_number); END IF;
saved:=saved+1;
END LOOP;
RETURN jsonb_build_object('conflicts','[]'::jsonb,'saved',saved); END $$;
REVOKE ALL ON FUNCTION public.save_class_test_scores(uuid,integer,jsonb,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_class_test_scores(uuid,integer,jsonb,text) TO authenticated;
CREATE FUNCTION public.label_class_test_scores(_labels jsonb) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ DECLARE r jsonb; BEGIN FOR r IN SELECT value FROM jsonb_array_elements(_labels) LOOP UPDATE public.score_entries SET test_number=(r->>'test_number')::integer WHERE id=(r->>'id')::uuid AND category='class_test'; IF NOT FOUND THEN RAISE EXCEPTION 'Entry unavailable'; END IF; END LOOP; END $$;
REVOKE ALL ON FUNCTION public.label_class_test_scores(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.label_class_test_scores(jsonb) TO authenticated;