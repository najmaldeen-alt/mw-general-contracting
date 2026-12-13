-- MW General Contracting: Supabase content and media storage
-- Apply after 001_create_tables.sql, 002_permissions.sql and 003_functions_triggers.sql.

CREATE TABLE IF NOT EXISTS public.content_documents (
  document_key TEXT PRIMARY KEY CHECK (document_key IN ('company', 'projects', 'advertisements')),
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by UUID REFERENCES auth.users(id)
);

INSERT INTO public.content_documents (document_key, payload)
VALUES
  ('company', jsonb_build_object(
    'companyName', 'مؤسسة إم دبليو للمقاولات العامة',
    'companyNameEn', 'MW General Contracting',
    'phone', '', 'whatsapp', '', 'officialEmail', '',
    'headOfficeAddress', '', 'primaryCity', '',
    'heroImage', '', 'aboutImage', '',
    'serviceScope', '', 'licenseInfo', '', 'warrantyPolicy', ''
  )),
  ('projects', jsonb_build_object('projects', '[]'::jsonb)),
  ('advertisements', jsonb_build_object('advertisements', '[]'::jsonb))
ON CONFLICT (document_key) DO NOTHING;

ALTER TABLE public.content_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.content_documents FROM anon, authenticated;
GRANT SELECT ON public.content_documents TO anon, authenticated;
GRANT INSERT, UPDATE ON public.content_documents TO authenticated;

DROP POLICY IF EXISTS "public_read_site_content" ON public.content_documents;
CREATE POLICY "public_read_site_content"
  ON public.content_documents FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "admin_insert_site_content" ON public.content_documents;
CREATE POLICY "admin_insert_site_content"
  ON public.content_documents FOR INSERT
  TO authenticated
  WITH CHECK (public.is_authorized_admin());

DROP POLICY IF EXISTS "admin_update_site_content" ON public.content_documents;
CREATE POLICY "admin_update_site_content"
  ON public.content_documents FOR UPDATE
  TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

-- Publicly readable images; only authenticated, allow-listed admins may mutate them.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'mw-site-media',
  'mw-site-media',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "public_read_mw_site_media" ON storage.objects;
CREATE POLICY "public_read_mw_site_media"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'mw-site-media');

DROP POLICY IF EXISTS "admin_upload_mw_site_media" ON storage.objects;
CREATE POLICY "admin_upload_mw_site_media"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'mw-site-media'
    AND public.is_authorized_admin()
    AND (storage.foldername(name))[1] IN ('company', 'projects', 'advertisements')
  );

DROP POLICY IF EXISTS "admin_update_mw_site_media" ON storage.objects;
CREATE POLICY "admin_update_mw_site_media"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'mw-site-media' AND public.is_authorized_admin())
  WITH CHECK (
    bucket_id = 'mw-site-media'
    AND public.is_authorized_admin()
    AND (storage.foldername(name))[1] IN ('company', 'projects', 'advertisements')
  );

DROP POLICY IF EXISTS "admin_delete_mw_site_media" ON storage.objects;
CREATE POLICY "admin_delete_mw_site_media"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'mw-site-media' AND public.is_authorized_admin());

CREATE OR REPLACE FUNCTION public.set_content_document_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  NEW.updated_by := auth.uid();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_content_documents_updated_at ON public.content_documents;
CREATE TRIGGER trg_content_documents_updated_at
  BEFORE UPDATE ON public.content_documents
  FOR EACH ROW EXECUTE FUNCTION public.set_content_document_updated_at();
