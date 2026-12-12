-- MW General Contracting - Migration 003: Triggers & Request Activity Automation

CREATE OR REPLACE FUNCTION public.set_quote_request_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_quote_requests_updated_at ON public.quote_requests;
CREATE TRIGGER trg_quote_requests_updated_at
  BEFORE UPDATE ON public.quote_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.set_quote_request_updated_at();

CREATE OR REPLACE FUNCTION public.log_quote_request_activity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    INSERT INTO public.request_activity (
      request_id, request_number, actor_user_id, action_type, previous_status, new_status, notes
    ) VALUES (
      NEW.id, NEW.request_number, NULL, 'request_created', NULL, NEW.status, 'إنشاء الطلب عبر الموقع'
    );
    RETURN NEW;
  ELSIF (TG_OP = 'UPDATE') THEN
    IF (NEW.status IS DISTINCT FROM OLD.status) THEN
      INSERT INTO public.request_activity (
        request_id, request_number, actor_user_id, action_type, previous_status, new_status, notes
      ) VALUES (
        NEW.id, NEW.request_number, auth.uid(), 'status_updated', OLD.status, NEW.status, NEW.admin_notes
      );
    ELSIF (NEW.admin_notes IS DISTINCT FROM OLD.admin_notes) THEN
      INSERT INTO public.request_activity (
        request_id, request_number, actor_user_id, action_type, previous_status, new_status, notes
      ) VALUES (
        NEW.id, NEW.request_number, auth.uid(), 'notes_updated', OLD.status, NEW.status, NEW.admin_notes
      );
    END IF;
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_quote_requests_activity ON public.quote_requests;
CREATE TRIGGER trg_quote_requests_activity
  AFTER INSERT OR UPDATE ON public.quote_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.log_quote_request_activity();
