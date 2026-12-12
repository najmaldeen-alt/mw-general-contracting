-- MW General Contracting - PostgreSQL / Supabase Migration 001
-- Creates core tables: quote_requests, request_activity, idempotency_keys, admin_users

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.quote_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 2 AND 120),
  phone TEXT NOT NULL CHECK (char_length(trim(phone)) BETWEEN 8 AND 24),
  service TEXT NOT NULL CHECK (service IN (
    'المقاولات العامة والبناء المتكامل',
    'الأعمال الإنشائية والخرسانة',
    'التشطيبات الداخلية والخارجية',
    'أعمال الترميم والتدعيم',
    'الأعمال الكهروميكانيكية والتكييف (MEP)',
    'أعمال البنية التحتية والشبكات',
    'الهياكل المعدنية والمستودعات',
    'إدارة المشاريع والإشراف الهندسي'
  )),
  city TEXT NOT NULL CHECK (char_length(trim(city)) BETWEEN 2 AND 80),
  district TEXT NOT NULL CHECK (char_length(trim(district)) BETWEEN 2 AND 100),
  project_type TEXT CHECK (project_type IS NULL OR char_length(trim(project_type)) <= 80),
  details TEXT CHECK (details IS NULL OR char_length(details) <= 3000),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN (
    'new',
    'reviewed',
    'contacted',
    'inspection_pending',
    'quotation_sent',
    'in_progress',
    'completed',
    'cancelled'
  )),
  admin_notes TEXT,
  source TEXT NOT NULL DEFAULT 'website',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_quote_requests_status ON public.quote_requests(status);
CREATE INDEX IF NOT EXISTS idx_quote_requests_created_at ON public.quote_requests(created_at DESC);

CREATE TABLE IF NOT EXISTS public.request_activity (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.quote_requests(id) ON DELETE CASCADE,
  request_number TEXT NOT NULL,
  actor_user_id UUID,
  action_type TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_request_activity_request_id ON public.request_activity(request_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.idempotency_keys (
  idempotency_key TEXT PRIMARY KEY,
  request_number TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id UUID PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
