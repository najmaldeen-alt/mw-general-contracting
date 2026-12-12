-- MW General Contracting - Migration 002: Row Level Security (RLS) & Permissions

ALTER TABLE public.quote_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.idempotency_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- Helper function verifying authorized admin by immutable user_id
CREATE OR REPLACE FUNCTION public.is_authorized_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()
  );
$$;

-- Revoke broad public table access; public submissions must go through Edge Function / RPC
REVOKE ALL ON public.quote_requests FROM anon, authenticated;
REVOKE ALL ON public.request_activity FROM anon, authenticated;
REVOKE ALL ON public.idempotency_keys FROM anon, authenticated;
REVOKE ALL ON public.admin_users FROM anon, authenticated;

GRANT SELECT, UPDATE ON public.quote_requests TO authenticated;
GRANT SELECT, INSERT ON public.request_activity TO authenticated;

-- Admin-only policies on quote_requests (no public read/update/delete, no open WITH CHECK (true))
CREATE POLICY "admin_select_quote_requests"
  ON public.quote_requests FOR SELECT
  TO authenticated
  USING (public.is_authorized_admin());

CREATE POLICY "admin_update_quote_requests"
  ON public.quote_requests FOR UPDATE
  TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

-- Admin-only policies on request_activity
CREATE POLICY "admin_select_request_activity"
  ON public.request_activity FOR SELECT
  TO authenticated
  USING (public.is_authorized_admin());

CREATE POLICY "admin_insert_request_activity"
  ON public.request_activity FOR INSERT
  TO authenticated
  WITH CHECK (public.is_authorized_admin());
