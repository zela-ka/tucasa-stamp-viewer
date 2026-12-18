ALTER TABLE public.summits ADD COLUMN template_json jsonb, ADD COLUMN background_image_url text;
COMMENT ON COLUMN public.summits.background_image_url IS 'Private summit-templates object path; resolve to a short-lived signed URL.';
ALTER TABLE public.summit_registrations ADD COLUMN status text NOT NULL DEFAULT 'pending', ADD COLUMN approved_at timestamptz, ADD COLUMN approved_by uuid;
ALTER TABLE public.summit_registrations ADD CONSTRAINT summit_registration_status CHECK (status IN ('pending','approved'));
CREATE INDEX summit_registration_status_idx ON public.summit_registrations(summit_id,status,created_at,id);
CREATE TABLE public.summit_approval_notifications(registration_id uuid PRIMARY KEY REFERENCES public.summit_registrations(id) ON DELETE CASCADE,status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','sending','accepted','failed')),detail text, sender_id text,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.summit_approval_notifications TO authenticated; GRANT ALL ON public.summit_approval_notifications TO service_role;
ALTER TABLE public.summit_approval_notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read approval notifications" ON public.summit_approval_notifications FOR SELECT TO authenticated USING((select public.is_tims_admin()));
CREATE OR REPLACE FUNCTION public.approve_summit_registration(registration_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.summit_registrations;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_tims_admin() THEN RAISE EXCEPTION 'Only Super Admins can approve registrations.'; END IF;
 SELECT * INTO r FROM public.summit_registrations WHERE id=registration_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Registration does not exist.'; END IF;
 IF r.status='pending' THEN
  UPDATE public.summit_registrations SET status='approved',approved_at=now(),approved_by=auth.uid() WHERE id=r.id;
  INSERT INTO public.summit_approval_notifications(registration_id) VALUES(r.id) ON CONFLICT DO NOTHING;
 END IF;
 RETURN r.id;
END; $$;
REVOKE ALL ON FUNCTION public.approve_summit_registration(uuid) FROM public,anon; GRANT EXECUTE ON FUNCTION public.approve_summit_registration(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.get_summit_ticket(registration_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.summit_registrations; s public.summits;
BEGIN
 SELECT * INTO r FROM public.summit_registrations WHERE id=registration_id AND user_id=auth.uid();
 IF NOT FOUND OR r.status<>'approved' THEN RAISE EXCEPTION 'Your ticket is available only after Admin approval.'; END IF;
 SELECT * INTO s FROM public.summits WHERE id=r.summit_id;
 RETURN jsonb_build_object('registration_id',r.id,'participant_name',r.full_name,'approved_at',r.approved_at,'summit_id',s.id,'title',s.title,'location',s.location,'start_date',s.start_date,'end_date',s.end_date,'template_json',s.template_json,'background_image_url',s.background_image_url);
END; $$;
REVOKE ALL ON FUNCTION public.get_summit_ticket(uuid) FROM public,anon; GRANT EXECUTE ON FUNCTION public.get_summit_ticket(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.validate_summit_template() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE t jsonb; l jsonb; n text;
BEGIN
 t:=NEW.template_json;
 IF NEW.background_image_url IS NOT NULL AND NEW.background_image_url NOT LIKE NEW.id::text||'/backgrounds/%' THEN RAISE EXCEPTION 'Invalid template background path.'; END IF;
 IF t IS NULL THEN RETURN NEW; END IF;
 IF jsonb_typeof(t)<>'object' OR octet_length(t::text)>100000 OR t->>'version'<>'1' OR jsonb_typeof(t->'layers')<>'array' OR NOT (t ?& ARRAY['width','height','backgroundColor','layers','version']) THEN RAISE EXCEPTION 'Invalid template design.'; END IF;
 IF jsonb_typeof(t->'width')<>'number' OR jsonb_typeof(t->'height')<>'number' OR (t->>'width')::numeric NOT BETWEEN 100 AND 2400 OR (t->>'height')::numeric NOT BETWEEN 100 AND 2400 OR jsonb_array_length(t->'layers')>100 OR (t->>'backgroundColor') !~ '^#[0-9A-Fa-f]{6}$' THEN RAISE EXCEPTION 'Invalid template size or color.'; END IF;
 FOR l IN SELECT value FROM jsonb_array_elements(t->'layers') LOOP
  IF NOT (l ?& ARRAY['id','kind','x','y','width','height']) OR l->>'kind' NOT IN ('text','image') OR length(l->>'id') NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Invalid template layer.'; END IF;
  FOREACH n IN ARRAY ARRAY['x','y','width','height'] LOOP
   IF jsonb_typeof(l->n)<>'number' OR (l->>n)::numeric NOT BETWEEN 0 AND 2400 THEN RAISE EXCEPTION 'Invalid layer coordinates.'; END IF;
  END LOOP;
  IF l->>'kind'='text' AND (NOT (l ?& ARRAY['text','fontSize','color','bold']) OR jsonb_typeof(l->'text')<>'string' OR length(l->>'text')>2000 OR jsonb_typeof(l->'fontSize')<>'number' OR (l->>'fontSize')::numeric NOT BETWEEN 8 AND 200 OR (l->>'color') !~ '^#[0-9A-Fa-f]{6}$' OR jsonb_typeof(l->'bold')<>'boolean') THEN RAISE EXCEPTION 'Invalid text layer.'; END IF;
  IF l->>'kind'='image' AND (NOT (l ? 'src') OR l->>'src' NOT LIKE NEW.id::text||'/backgrounds/%') THEN RAISE EXCEPTION 'Invalid image layer.'; END IF;
 END LOOP;
 RETURN NEW;
END; $$;
CREATE TRIGGER validate_summit_template BEFORE INSERT OR UPDATE OF template_json,background_image_url ON public.summits FOR EACH ROW EXECUTE FUNCTION public.validate_summit_template();
CREATE POLICY "admins upload summit images" ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='summit-templates' AND (select public.is_tims_admin()) AND split_part(name,'/',2) IN ('backgrounds','sources') AND split_part(name,'/',1) IN (SELECT id::text FROM public.summits));
CREATE POLICY "read approved summit images" ON storage.objects FOR SELECT TO authenticated USING(bucket_id='summit-templates' AND ((select public.is_tims_admin()) OR (split_part(name,'/',2)='backgrounds' AND split_part(name,'/',1) IN (SELECT summit_id::text FROM public.summit_registrations WHERE user_id=(select auth.uid()) AND status='approved'))));