ALTER TABLE public.classes ADD COLUMN IF NOT EXISTS marks_locked boolean NOT NULL DEFAULT false;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS move_activity jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE OR REPLACE FUNCTION public.student_move_details(_student_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public AS $$
DECLARE output jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
 SELECT jsonb_build_object('source',jsonb_build_object('id',c.id,'name',c.name,'term_id',c.term_id,'marks_locked',c.marks_locked),'counts',jsonb_build_object('classwork',(SELECT count(*) FROM public.score_entries WHERE student_id=s.id AND category='classwork'),'homework',(SELECT count(*) FROM public.score_entries WHERE student_id=s.id AND category='homework'),'class_test',(SELECT count(*) FROM public.score_entries WHERE student_id=s.id AND category='class_test'),'exams',(SELECT count(*) FROM public.exam_scores WHERE student_id=s.id),'grades',(SELECT count(*) FROM public.calculated_results WHERE student_id=s.id),'history',(SELECT count(*) FROM public.score_history WHERE student_id=s.id),'midterms',(SELECT count(*) FROM public.midterm_scores WHERE student_id=s.id)), 'subjects',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',cs.id,'name',cs.subject_name,'records',r.n) ORDER BY cs.subject_name) FROM (SELECT subject_id,count(*) n FROM (SELECT subject_id FROM public.score_entries WHERE student_id=s.id UNION ALL SELECT subject_id FROM public.exam_scores WHERE student_id=s.id UNION ALL SELECT subject_id FROM public.calculated_results WHERE student_id=s.id UNION ALL SELECT subject_id FROM public.score_history WHERE student_id=s.id UNION ALL SELECT subject_id FROM public.midterm_scores WHERE student_id=s.id) a WHERE subject_id IS NOT NULL GROUP BY subject_id) r JOIN public.class_subjects cs ON cs.id=r.subject_id),'[]'::jsonb),'tests',COALESCE((SELECT jsonb_agg(n ORDER BY n) FROM (SELECT DISTINCT test_number n FROM public.score_entries WHERE student_id=s.id AND category='class_test' AND test_number IS NOT NULL) t),'[]'::jsonb)) INTO output FROM public.students s JOIN public.classes c ON c.id=s.class_id WHERE s.id=_student_id AND c.user_id=auth.uid();
 IF output IS NULL THEN RAISE EXCEPTION 'Student not accessible'; END IF;
 RETURN output;
END $$;

CREATE OR REPLACE FUNCTION public.remap_moved_student_history() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE event jsonb; item record; target uuid;
BEGIN
 IF OLD.class_id IS NOT DISTINCT FROM NEW.class_id THEN RETURN NEW; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.classes WHERE id=OLD.class_id AND user_id=auth.uid()) OR NOT EXISTS(SELECT 1 FROM public.classes WHERE id=NEW.class_id AND user_id=auth.uid()) THEN RAISE EXCEPTION 'Move not permitted'; END IF;
 event := NEW.move_activity->-1;
 IF event->>'source_id' IS DISTINCT FROM OLD.class_id::text OR event->>'target_id' IS DISTINCT FROM NEW.class_id::text THEN RAISE EXCEPTION 'Use move_student to move records'; END IF;
 FOR item IN SELECT key,value FROM jsonb_each_text(event->'mapping') LOOP
  target := item.value::uuid;
  IF NOT EXISTS(SELECT 1 FROM public.class_subjects WHERE id=target AND class_id=NEW.class_id) OR NOT EXISTS(SELECT 1 FROM public.class_subjects WHERE id=item.key::uuid AND class_id=OLD.class_id) THEN RAISE EXCEPTION 'Invalid history mapping'; END IF;
  UPDATE public.score_history SET subject_id=target WHERE student_id=NEW.id AND subject_id=item.key::uuid;
 END LOOP;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.remap_moved_student_history() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER remap_moved_student_history AFTER UPDATE OF class_id ON public.students FOR EACH ROW EXECUTE FUNCTION public.remap_moved_student_history();

CREATE OR REPLACE FUNCTION public.move_student(_student_id uuid,_target_class_id uuid,_subject_mapping jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE s public.students%rowtype; source public.classes%rowtype; target public.classes%rowtype; subject record; choice jsonb; dest uuid; resolved jsonb := '{}'::jsonb; used uuid[] := '{}'; n bigint; event jsonb; expected uuid;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
 expected := (_subject_mapping->>'source_class_id')::uuid;
 IF expected IS NULL THEN RAISE EXCEPTION 'Source class required'; END IF;
 PERFORM id FROM public.classes WHERE id IN (expected,_target_class_id) AND user_id=auth.uid() ORDER BY id FOR UPDATE;
 SELECT * INTO s FROM public.students WHERE id=_student_id FOR UPDATE;
 IF NOT FOUND OR s.class_id IS DISTINCT FROM expected THEN RAISE EXCEPTION 'STUDENT_MOVED'; END IF;
 SELECT * INTO source FROM public.classes WHERE id=s.class_id AND user_id=auth.uid();
 IF NOT FOUND THEN RAISE EXCEPTION 'Source class not accessible'; END IF;
 SELECT * INTO target FROM public.classes WHERE id=_target_class_id AND user_id=auth.uid();
 IF NOT FOUND THEN RAISE EXCEPTION 'Target class not accessible'; END IF;
 IF source.id=target.id THEN RAISE EXCEPTION 'Choose another class'; END IF;
 IF source.marks_locked OR target.marks_locked THEN RAISE EXCEPTION 'Marks locked'; END IF;
 IF target.is_archived THEN RAISE EXCEPTION 'Target class archived'; END IF;
 PERFORM id FROM public.score_entries WHERE student_id=s.id FOR UPDATE;
 PERFORM id FROM public.exam_scores WHERE student_id=s.id FOR UPDATE;
 PERFORM id FROM public.calculated_results WHERE student_id=s.id FOR UPDATE;
 PERFORM id FROM public.midterm_scores WHERE student_id=s.id FOR UPDATE;
 FOR subject IN SELECT DISTINCT a.subject_id,cs.subject_name,cs.class_id FROM (SELECT subject_id FROM public.score_entries WHERE student_id=s.id UNION ALL SELECT subject_id FROM public.exam_scores WHERE student_id=s.id UNION ALL SELECT subject_id FROM public.calculated_results WHERE student_id=s.id UNION ALL SELECT subject_id FROM public.score_history WHERE student_id=s.id UNION ALL SELECT subject_id FROM public.midterm_scores WHERE student_id=s.id) a JOIN public.class_subjects cs ON cs.id=a.subject_id WHERE a.subject_id IS NOT NULL LOOP
  IF subject.class_id<>source.id THEN RAISE EXCEPTION 'Record subject not in source class'; END IF;
  choice := _subject_mapping->'subjects'->subject.subject_id::text;
  IF choice IS NULL THEN RAISE EXCEPTION 'Every subject needs a mapping'; END IF;
  IF choice->>'target_id' IS NOT NULL THEN
   dest := (choice->>'target_id')::uuid;
   IF NOT EXISTS(SELECT 1 FROM public.class_subjects WHERE id=dest AND class_id=target.id) THEN RAISE EXCEPTION 'Mapped subject not in target class'; END IF;
  ELSIF choice->>'create'='true' THEN
   SELECT id INTO dest FROM public.class_subjects WHERE class_id=target.id AND lower(regexp_replace(btrim(subject_name),'\s+',' ','g'))=lower(regexp_replace(btrim(subject.subject_name),'\s+',' ','g')) ORDER BY created_at,id LIMIT 1;
   IF dest IS NULL THEN INSERT INTO public.class_subjects(class_id,subject_name) VALUES(target.id,subject.subject_name) RETURNING id INTO dest; END IF;
  ELSE RAISE EXCEPTION 'Invalid subject mapping'; END IF;
  IF dest=ANY(used) THEN RAISE EXCEPTION 'Target subject already selected'; END IF;
  used := array_append(used,dest);
  resolved := resolved || jsonb_build_object(subject.subject_id::text,dest);
 END LOOP;
 SELECT (SELECT count(*) FROM public.score_entries WHERE student_id=s.id)+(SELECT count(*) FROM public.exam_scores WHERE student_id=s.id)+(SELECT count(*) FROM public.calculated_results WHERE student_id=s.id)+(SELECT count(*) FROM public.score_history WHERE student_id=s.id)+(SELECT count(*) FROM public.midterm_scores WHERE student_id=s.id) INTO n;
 UPDATE public.score_entries SET subject_id=(resolved->>subject_id::text)::uuid WHERE student_id=s.id AND subject_id IS NOT NULL;
 UPDATE public.exam_scores SET subject_id=(resolved->>subject_id::text)::uuid WHERE student_id=s.id AND subject_id IS NOT NULL;
 UPDATE public.calculated_results SET subject_id=(resolved->>subject_id::text)::uuid WHERE student_id=s.id AND subject_id IS NOT NULL;
 UPDATE public.midterm_scores SET subject_id=(resolved->>subject_id::text)::uuid WHERE student_id=s.id AND subject_id IS NOT NULL;
 event := jsonb_build_object('id',gen_random_uuid(),'created_at',now(),'source_id',source.id,'target_id',target.id,'message',s.name||' moved from '||source.name||' to '||target.name||'.','mapping',resolved,'records',n);
 UPDATE public.students SET class_id=target.id,move_activity=move_activity||jsonb_build_array(event) WHERE id=s.id;
 RETURN jsonb_build_object('records',n,'mapping',resolved);
END $$;

CREATE OR REPLACE FUNCTION public.recent_student_moves() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
 SELECT COALESCE(jsonb_agg(event ORDER BY event->>'created_at' DESC),'[]'::jsonb) FROM (SELECT event-'mapping' AS event FROM public.students s JOIN public.classes c ON c.id=s.class_id CROSS JOIN LATERAL jsonb_array_elements(s.move_activity) event WHERE c.user_id=auth.uid() ORDER BY event->>'created_at' DESC LIMIT 10) events;
$$;
REVOKE ALL ON FUNCTION public.student_move_details(uuid), public.move_student(uuid,uuid,jsonb), public.recent_student_moves() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.student_move_details(uuid), public.move_student(uuid,uuid,jsonb), public.recent_student_moves() TO authenticated;
