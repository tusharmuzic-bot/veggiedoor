
-- 1. OTP lifecycle columns
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS otp_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS otp_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS otp_locked_until timestamptz;

-- 2. Enrich OTP generation trigger with expiry (30 min window)
CREATE OR REPLACE FUNCTION public.trg_orders_lifecycle_timestamps()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'out_for_delivery' AND (OLD.status IS DISTINCT FROM NEW.status) AND NEW.delivery_otp IS NULL THEN
    NEW.delivery_otp := lpad(floor(random() * 1000000)::text, 6, '0');
    NEW.otp_expires_at := now() + interval '30 minutes';
    NEW.otp_attempts := 0;
    NEW.otp_locked_until := NULL;
  END IF;
  IF NEW.status = 'delivered' AND OLD.status IS DISTINCT FROM NEW.status AND NEW.delivered_at IS NULL THEN
    NEW.delivered_at := now();
  END IF;
  IF NEW.status = 'cancelled' AND OLD.status IS DISTINCT FROM NEW.status AND NEW.cancelled_at IS NULL THEN
    NEW.cancelled_at := now();
  END IF;
  RETURN NEW;
END;
$$;

-- 3. Verification attempts log
CREATE TABLE IF NOT EXISTS public.otp_verification_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  actor_id uuid,
  actor_email text,
  success boolean NOT NULL,
  reason text,
  attempt_number integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.otp_verification_attempts TO authenticated;
GRANT ALL ON public.otp_verification_attempts TO service_role;
ALTER TABLE public.otp_verification_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read otp attempts"
  ON public.otp_verification_attempts FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX IF NOT EXISTS idx_otp_attempts_order ON public.otp_verification_attempts(order_id, created_at DESC);

-- 4. Atomic verify function (rate-limited, lockout-aware, audit-logged)
CREATE OR REPLACE FUNCTION public.verify_delivery_otp(_order_id uuid, _otp text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  o public.orders%ROWTYPE;
  max_attempts constant integer := 5;
  lockout_minutes constant integer := 15;
  new_attempts integer;
  actor_email text;
  reason text;
  success boolean := false;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO o FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'order not found';
  END IF;

  SELECT email INTO actor_email FROM auth.users WHERE id = auth.uid();

  IF o.otp_verified_at IS NOT NULL THEN
    reason := 'already_verified';
    INSERT INTO public.otp_verification_attempts(order_id, actor_id, actor_email, success, reason, attempt_number)
      VALUES (_order_id, auth.uid(), actor_email, false, reason, o.otp_attempts);
    RETURN jsonb_build_object('ok', false, 'reason', reason);
  END IF;

  IF o.otp_locked_until IS NOT NULL AND o.otp_locked_until > now() THEN
    reason := 'locked';
    INSERT INTO public.otp_verification_attempts(order_id, actor_id, actor_email, success, reason, attempt_number)
      VALUES (_order_id, auth.uid(), actor_email, false, reason, o.otp_attempts);
    RETURN jsonb_build_object('ok', false, 'reason', reason, 'locked_until', o.otp_locked_until);
  END IF;

  IF o.otp_expires_at IS NOT NULL AND o.otp_expires_at < now() THEN
    reason := 'expired';
    INSERT INTO public.otp_verification_attempts(order_id, actor_id, actor_email, success, reason, attempt_number)
      VALUES (_order_id, auth.uid(), actor_email, false, reason, o.otp_attempts);
    RETURN jsonb_build_object('ok', false, 'reason', reason);
  END IF;

  IF o.delivery_otp IS NULL THEN
    reason := 'no_otp';
    INSERT INTO public.otp_verification_attempts(order_id, actor_id, actor_email, success, reason, attempt_number)
      VALUES (_order_id, auth.uid(), actor_email, false, reason, o.otp_attempts);
    RETURN jsonb_build_object('ok', false, 'reason', reason);
  END IF;

  new_attempts := COALESCE(o.otp_attempts, 0) + 1;

  IF btrim(_otp) = o.delivery_otp THEN
    success := true;
    UPDATE public.orders
       SET otp_verified_at = now(),
           otp_attempts = new_attempts,
           otp_locked_until = NULL
     WHERE id = _order_id;
    reason := 'success';
  ELSE
    IF new_attempts >= max_attempts THEN
      UPDATE public.orders
         SET otp_attempts = new_attempts,
             otp_locked_until = now() + (lockout_minutes || ' minutes')::interval
       WHERE id = _order_id;
      reason := 'locked_after_max_attempts';
    ELSE
      UPDATE public.orders
         SET otp_attempts = new_attempts
       WHERE id = _order_id;
      reason := 'mismatch';
    END IF;
  END IF;

  INSERT INTO public.otp_verification_attempts(order_id, actor_id, actor_email, success, reason, attempt_number)
    VALUES (_order_id, auth.uid(), actor_email, success, reason, new_attempts);

  RETURN jsonb_build_object(
    'ok', success,
    'reason', reason,
    'attempts_remaining', GREATEST(0, max_attempts - new_attempts),
    'locked_until', (SELECT otp_locked_until FROM public.orders WHERE id = _order_id)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.verify_delivery_otp(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_delivery_otp(uuid, text) TO authenticated;

-- 5. Audit-log trigger for orders lifecycle (status, OTP verify, POD upload)
CREATE OR REPLACE FUNCTION public.log_order_lifecycle_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor_email text;
  changes jsonb := '{}'::jsonb;
BEGIN
  SELECT email INTO actor_email FROM auth.users WHERE id = auth.uid();

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    changes := changes || jsonb_build_object('status', jsonb_build_object('before', OLD.status, 'after', NEW.status));
  END IF;
  IF NEW.otp_verified_at IS DISTINCT FROM OLD.otp_verified_at AND NEW.otp_verified_at IS NOT NULL THEN
    changes := changes || jsonb_build_object('otp_verified_at', NEW.otp_verified_at);
  END IF;
  IF NEW.proof_photo_url IS DISTINCT FROM OLD.proof_photo_url AND NEW.proof_photo_url IS NOT NULL THEN
    changes := changes || jsonb_build_object('proof_photo_uploaded', true);
  END IF;
  IF NEW.driver_name IS DISTINCT FROM OLD.driver_name OR NEW.driver_phone IS DISTINCT FROM OLD.driver_phone THEN
    changes := changes || jsonb_build_object('driver', jsonb_build_object('name', NEW.driver_name, 'phone', NEW.driver_phone));
  END IF;

  IF changes <> '{}'::jsonb THEN
    INSERT INTO public.admin_activity_log(actor_id, actor_email, action, entity, entity_id, metadata)
    VALUES (
      auth.uid(),
      actor_email,
      'order.lifecycle_change',
      'orders',
      NEW.id,
      jsonb_build_object('order_number', NEW.order_number, 'changes', changes)
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS orders_audit_lifecycle ON public.orders;
CREATE TRIGGER orders_audit_lifecycle
  AFTER UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.log_order_lifecycle_changes();

-- 6. Auto admin notifications for OTP verification / POD / delivered
CREATE OR REPLACE FUNCTION public.notify_admins_on_order_completion()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.otp_verified_at IS DISTINCT FROM OLD.otp_verified_at AND NEW.otp_verified_at IS NOT NULL THEN
    INSERT INTO public.admin_notifications(kind, title, body, entity, entity_id, metadata)
    VALUES ('order_verified', 'OTP verified · ' || NEW.order_number,
            'Delivery OTP verified for order ' || NEW.order_number,
            'orders', NEW.id, jsonb_build_object('order_number', NEW.order_number));
  END IF;
  IF NEW.proof_photo_url IS DISTINCT FROM OLD.proof_photo_url AND NEW.proof_photo_url IS NOT NULL THEN
    INSERT INTO public.admin_notifications(kind, title, body, entity, entity_id, metadata)
    VALUES ('order_pod', 'Proof of delivery uploaded · ' || NEW.order_number,
            'Rider uploaded POD photo for order ' || NEW.order_number,
            'orders', NEW.id, jsonb_build_object('order_number', NEW.order_number, 'photo', NEW.proof_photo_url));
  END IF;
  IF NEW.status = 'delivered' AND OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.admin_notifications(kind, title, body, entity, entity_id, metadata)
    VALUES ('order_delivered', 'Order delivered · ' || NEW.order_number,
            'Order ' || NEW.order_number || ' marked delivered',
            'orders', NEW.id, jsonb_build_object('order_number', NEW.order_number, 'total', NEW.total));
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS orders_completion_notify ON public.orders;
CREATE TRIGGER orders_completion_notify
  AFTER UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.notify_admins_on_order_completion();

-- 7. Ensure orders table publishes UPDATE events for realtime consumers
ALTER TABLE public.orders REPLICA IDENTITY FULL;
