CREATE TABLE IF NOT EXISTS public.order_internal_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'admin_note',
  ref_id uuid,
  note text,
  actor_id uuid,
  actor_email text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.order_internal_notes TO authenticated;
GRANT ALL ON public.order_internal_notes TO service_role;

ALTER TABLE public.order_internal_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage order internal notes" ON public.order_internal_notes;
CREATE POLICY "Admins manage order internal notes" ON public.order_internal_notes
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX IF NOT EXISTS order_internal_notes_order_idx ON public.order_internal_notes(order_id);

-- Migrate existing internal data
INSERT INTO public.order_internal_notes (order_id, kind, note, created_at)
SELECT id, 'admin_note', admin_notes, now()
FROM public.orders WHERE admin_notes IS NOT NULL AND btrim(admin_notes) <> '';

INSERT INTO public.order_internal_notes (order_id, kind, ref_id, note, actor_id, actor_email, created_at)
SELECT order_id, 'event', id, internal_note, actor_id, actor_email, created_at
FROM public.order_status_events WHERE internal_note IS NOT NULL;

INSERT INTO public.order_internal_notes (order_id, kind, ref_id, note, created_at)
SELECT order_id, 'refund', id, internal_note, created_at
FROM public.refund_requests WHERE internal_note IS NOT NULL;

-- Remove internal columns from customer-readable tables
ALTER TABLE public.orders DROP COLUMN IF EXISTS admin_notes;
ALTER TABLE public.order_status_events DROP COLUMN IF EXISTS internal_note;
ALTER TABLE public.order_status_events DROP COLUMN IF EXISTS actor_email;
ALTER TABLE public.refund_requests DROP COLUMN IF EXISTS internal_note;

-- Triggers referencing orders.admin_notes must be updated
CREATE OR REPLACE FUNCTION public.enforce_order_payment_on_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  NEW.payment_status := 'pending';
  NEW.transaction_id := NULL;
  NEW.status := 'pending';

  NEW.delivery_otp := NULL;
  NEW.otp_expires_at := NULL;
  NEW.otp_verified_at := NULL;
  NEW.otp_attempts := 0;
  NEW.otp_locked_until := NULL;

  NEW.driver_name := NULL;
  NEW.driver_phone := NULL;
  NEW.driver_vehicle := NULL;
  NEW.delivered_at := NULL;
  NEW.delivered_by := NULL;
  NEW.cancelled_at := NULL;
  NEW.proof_photo_url := NULL;
  NEW.proof_signature_url := NULL;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.enforce_order_customer_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF current_setting('app.totals_recompute', true) = '1' THEN
    RETURN NEW;
  END IF;

  IF public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  NEW.user_id           := OLD.user_id;
  NEW.payment_status    := OLD.payment_status;
  NEW.payment_method    := OLD.payment_method;
  NEW.transaction_id    := OLD.transaction_id;
  NEW.subtotal          := OLD.subtotal;
  NEW.delivery_fee      := OLD.delivery_fee;
  NEW.platform_fee      := OLD.platform_fee;
  NEW.taxes             := OLD.taxes;
  NEW.discount          := OLD.discount;
  NEW.total             := OLD.total;
  NEW.coupon_code       := OLD.coupon_code;
  NEW.invoice_number    := OLD.invoice_number;
  NEW.order_number      := OLD.order_number;
  NEW.delivery_otp      := OLD.delivery_otp;
  NEW.otp_expires_at    := OLD.otp_expires_at;
  NEW.otp_attempts      := OLD.otp_attempts;
  NEW.otp_locked_until  := OLD.otp_locked_until;
  NEW.otp_verified_at   := OLD.otp_verified_at;
  NEW.rider_commission  := OLD.rider_commission;
  NEW.rider_payment_status := OLD.rider_payment_status;
  NEW.driver_id         := OLD.driver_id;

  IF OLD.driver_id IS NOT NULL AND OLD.driver_id = auth.uid() THEN
    NEW.delivery_type    := OLD.delivery_type;
    NEW.address_snapshot := OLD.address_snapshot;
    NEW.notes            := OLD.notes;
    NEW.special_instructions := OLD.special_instructions;
    NEW.cancelled_at     := OLD.cancelled_at;

    IF NEW.status IS DISTINCT FROM OLD.status
       AND NEW.status NOT IN ('preparing','packed','out_for_delivery','delivered') THEN
      RAISE EXCEPTION 'riders may only advance delivery status';
    END IF;

    IF NEW.status = 'delivered' AND OLD.status <> 'delivered' AND NEW.delivered_at IS NULL THEN
      NEW.delivered_at := now();
    END IF;

    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT (OLD.status IN ('pending','confirmed') AND NEW.status = 'cancelled') THEN
      RAISE EXCEPTION 'customers may only cancel a pending or confirmed order';
    END IF;
  END IF;

  NEW.delivery_type     := OLD.delivery_type;
  NEW.proof_photo_url   := OLD.proof_photo_url;
  NEW.proof_signature_url := OLD.proof_signature_url;
  NEW.driver_name       := OLD.driver_name;
  NEW.driver_phone      := OLD.driver_phone;
  NEW.driver_vehicle    := OLD.driver_vehicle;
  NEW.delivered_by      := OLD.delivered_by;
  NEW.delivered_at      := OLD.delivered_at;
  NEW.address_snapshot  := OLD.address_snapshot;

  IF NEW.status = 'cancelled' AND OLD.status <> 'cancelled' AND NEW.cancelled_at IS NULL THEN
    NEW.cancelled_at := now();
  ELSE
    NEW.cancelled_at := OLD.cancelled_at;
  END IF;

  RETURN NEW;
END;
$function$;