-- MW General Contracting: security hardening for Supabase
-- Run after migrations 001-004. Safe to re-run.
-- Private helper avoids exposing a SECURITY DEFINER RPC through the public Data API.

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.is_authorized_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users AS au
    WHERE au.user_id = (SELECT auth.uid())
  );
$fn$;
REVOKE ALL ON FUNCTION private.is_authorized_admin() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.is_authorized_admin() TO authenticated;

ALTER TABLE public.quote_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.idempotency_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.quote_requests FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.request_activity FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.idempotency_keys FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.admin_users FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE ON TABLE public.quote_requests TO authenticated;
GRANT SELECT, INSERT ON TABLE public.request_activity TO authenticated;

DROP POLICY IF EXISTS admin_select_quote_requests ON public.quote_requests;
CREATE POLICY admin_select_quote_requests ON public.quote_requests
  FOR SELECT TO authenticated USING ((SELECT private.is_authorized_admin()));
DROP POLICY IF EXISTS admin_update_quote_requests ON public.quote_requests;
CREATE POLICY admin_update_quote_requests ON public.quote_requests
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_authorized_admin()))
  WITH CHECK ((SELECT private.is_authorized_admin()));
DROP POLICY IF EXISTS admin_select_request_activity ON public.request_activity;
CREATE POLICY admin_select_request_activity ON public.request_activity
  FOR SELECT TO authenticated USING ((SELECT private.is_authorized_admin()));
DROP POLICY IF EXISTS admin_insert_request_activity ON public.request_activity;
CREATE POLICY admin_insert_request_activity ON public.request_activity
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_authorized_admin()));

CREATE TABLE IF NOT EXISTS public.content_documents (
  document_key text PRIMARY KEY CHECK (document_key IN ('company', 'projects', 'advertisements')),
  payload jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id)
);
INSERT INTO public.content_documents (document_key, payload)
VALUES
 ('company', jsonb_build_object(
  'companyName','مؤسسة إم دبليو للمقاولات العامة',
  'companyNameEn','MW General Contracting',
  'phone','','whatsapp','','officialEmail','',
  'headOfficeAddress','','primaryCity','',
  'heroImage','','aboutImage','','serviceScope','','licenseInfo','','warrantyPolicy',''
 )),
 ('projects', jsonb_build_object('projects','[]'::jsonb)),
 ('advertisements', jsonb_build_object('advertisements','[]'::jsonb))
ON CONFLICT (document_key) DO NOTHING;

ALTER TABLE public.content_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.content_documents FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.content_documents TO anon, authenticated;
GRANT INSERT, UPDATE ON TABLE public.content_documents TO authenticated;
DROP POLICY IF EXISTS public_read_site_content ON public.content_documents;
CREATE POLICY public_read_site_content ON public.content_documents
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS admin_insert_site_content ON public.content_documents;
CREATE POLICY admin_insert_site_content ON public.content_documents
  FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_authorized_admin()));
DROP POLICY IF EXISTS admin_update_site_content ON public.content_documents;
CREATE POLICY admin_update_site_content ON public.content_documents
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_authorized_admin()))
  WITH CHECK ((SELECT private.is_authorized_admin()));

INSERT INTO storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
VALUES ('mw-site-media','mw-site-media',true,5242880,ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE SET
 public=EXCLUDED.public,
 file_size_limit=EXCLUDED.file_size_limit,
 allowed_mime_types=EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS public_read_mw_site_media ON storage.objects;
CREATE POLICY public_read_mw_site_media ON storage.objects
 FOR SELECT TO anon,authenticated USING (bucket_id='mw-site-media');
DROP POLICY IF EXISTS admin_upload_mw_site_media ON storage.objects;
CREATE POLICY admin_upload_mw_site_media ON storage.objects
 FOR INSERT TO authenticated WITH CHECK (
  bucket_id='mw-site-media'
  AND (SELECT private.is_authorized_admin())
  AND (storage.foldername(name))[1] IN ('company','projects','advertisements')
 );
DROP POLICY IF EXISTS admin_update_mw_site_media ON storage.objects;
CREATE POLICY admin_update_mw_site_media ON storage.objects
 FOR UPDATE TO authenticated
 USING (bucket_id='mw-site-media' AND (SELECT private.is_authorized_admin()))
 WITH CHECK (
  bucket_id='mw-site-media'
  AND (SELECT private.is_authorized_admin())
  AND (storage.foldername(name))[1] IN ('company','projects','advertisements')
 );
DROP POLICY IF EXISTS admin_delete_mw_site_media ON storage.objects;
CREATE POLICY admin_delete_mw_site_media ON storage.objects
 FOR DELETE TO authenticated USING (
  bucket_id='mw-site-media'
  AND (SELECT private.is_authorized_admin())
  AND (storage.foldername(name))[1] IN ('company','projects','advertisements')
 );

CREATE OR REPLACE FUNCTION public.set_quote_request_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path=''
AS $fn$
BEGIN NEW.updated_at := pg_catalog.now(); RETURN NEW; END;
$fn$;
DROP TRIGGER IF EXISTS trg_quote_requests_updated_at ON public.quote_requests;
CREATE TRIGGER trg_quote_requests_updated_at BEFORE UPDATE ON public.quote_requests
 FOR EACH ROW EXECUTE FUNCTION public.set_quote_request_updated_at();

CREATE OR REPLACE FUNCTION public.log_quote_request_activity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
BEGIN
 IF (TG_OP='INSERT') THEN
  INSERT INTO public.request_activity
   (request_id,request_number,actor_user_id,action_type,previous_status,new_status,notes)
  VALUES (NEW.id,NEW.request_number,NULL,'request_created',NULL,NEW.status,'إنشاء الطلب عبر الموقع');
  RETURN NEW;
 ELSIF (TG_OP='UPDATE') THEN
  IF (NEW.status IS DISTINCT FROM OLD.status) THEN
   INSERT INTO public.request_activity
    (request_id,request_number,actor_user_id,action_type,previous_status,new_status,notes)
   VALUES (NEW.id,NEW.request_number,auth.uid(),'status_updated',OLD.status,NEW.status,NEW.admin_notes);
  ELSIF (NEW.admin_notes IS DISTINCT FROM OLD.admin_notes) THEN
   INSERT INTO public.request_activity
    (request_id,request_number,actor_user_id,action_type,previous_status,new_status,notes)
   VALUES (NEW.id,NEW.request_number,auth.uid(),'notes_updated',OLD.status,NEW.status,NEW.admin_notes);
  END IF;
  RETURN NEW;
 END IF;
 RETURN NULL;
END;
$fn$;
REVOKE ALL ON FUNCTION public.log_quote_request_activity() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_quote_requests_activity ON public.quote_requests;
CREATE TRIGGER trg_quote_requests_activity AFTER INSERT OR UPDATE ON public.quote_requests
 FOR EACH ROW EXECUTE FUNCTION public.log_quote_request_activity();

CREATE OR REPLACE FUNCTION public.set_content_document_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path=''
AS $fn$
BEGIN NEW.updated_at := pg_catalog.now(); NEW.updated_by := auth.uid(); RETURN NEW; END;
$fn$;
DROP TRIGGER IF EXISTS trg_content_documents_updated_at ON public.content_documents;
CREATE TRIGGER trg_content_documents_updated_at BEFORE UPDATE ON public.content_documents
 FOR EACH ROW EXECUTE FUNCTION public.set_content_document_updated_at();
