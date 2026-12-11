CREATE OR REPLACE FUNCTION public.remap_moved_student_history() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE event jsonb; item record; target uuid; source_class public.classes%rowtype; target_class public.classes%rowtype;
BEGIN
 IF OLD.class_id IS NOT DISTINCT FROM NEW.class_id THEN RETURN NEW; END IF;
 SELECT * INTO source_class FROM public.classes WHERE id=OLD.class_id AND user_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Move not permitted'; END IF;
 SELECT * INTO target_class FROM public.classes WHERE id=NEW.class_id AND user_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Move not permitted'; END IF;
 IF source_class.marks_locked OR target_class.marks_locked OR target_class.is_archived THEN RAISE EXCEPTION 'Class move blocked'; END IF;
 event := NEW.move_activity->-1;
 IF event->>'source_id' IS DISTINCT FROM OLD.class_id::text OR event->>'target_id' IS DISTINCT FROM NEW.class_id::text OR NEW.move_activity IS NOT DISTINCT FROM OLD.move_activity THEN RAISE EXCEPTION 'Use move_student to move records'; END IF;
 IF EXISTS(SELECT 1 FROM (SELECT subject_id FROM public.score_entries WHERE student_id=NEW.id UNION ALL SELECT subject_id FROM public.exam_scores WHERE student_id=NEW.id UNION ALL SELECT subject_id FROM public.calculated_results WHERE student_id=NEW.id UNION ALL SELECT subject_id FROM public.midterm_scores WHERE student_id=NEW.id) r WHERE r.subject_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.class_subjects WHERE id=r.subject_id AND class_id=NEW.class_id)) THEN RAISE EXCEPTION 'Every record must move'; END IF;
 IF EXISTS(SELECT 1 FROM public.score_history WHERE student_id=NEW.id AND subject_id IS NOT NULL AND NOT COALESCE((event->'mapping') ? subject_id::text,false)) THEN RAISE EXCEPTION 'Every history subject needs a mapping'; END IF;
 IF (SELECT count(*) FROM jsonb_each_text(event->'mapping')) <> (SELECT count(DISTINCT value) FROM jsonb_each_text(event->'mapping')) THEN RAISE EXCEPTION 'Target subject already selected'; END IF;
 FOR item IN SELECT key,value FROM jsonb_each_text(event->'mapping') LOOP
  target := item.value::uuid;
  IF NOT EXISTS(SELECT 1 FROM public.class_subjects WHERE id=target AND class_id=NEW.class_id) OR NOT EXISTS(SELECT 1 FROM public.class_subjects WHERE id=item.key::uuid AND class_id=OLD.class_id) THEN RAISE EXCEPTION 'Invalid history mapping'; END IF;
  UPDATE public.score_history SET subject_id=target WHERE student_id=NEW.id AND subject_id=item.key::uuid;
 END LOOP;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.remap_moved_student_history() FROM PUBLIC,anon,authenticated;