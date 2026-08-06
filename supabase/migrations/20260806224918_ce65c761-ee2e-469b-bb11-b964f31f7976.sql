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

  -- Payment state is only ever promoted by verified server-side settlement.
  NEW.payment_status := 'pending';
  NEW.transaction_id := NULL;
  NEW.status := 'pending';

  -- Delivery OTP and its rate-limit state are server-generated only. A
  -- customer-chosen OTP would let the buyer self-confirm delivery.
  NEW.delivery_otp := NULL;
  NEW.otp_expires_at := NULL;
  NEW.otp_verified_at := NULL;
  NEW.otp_attempts := 0;
  NEW.otp_locked_until := NULL;

  -- Fulfilment/proof metadata belongs to admins and drivers, never the buyer.
  NEW.driver_name := NULL;
  NEW.driver_phone := NULL;
  NEW.driver_vehicle := NULL;
  NEW.delivered_at := NULL;
  NEW.delivered_by := NULL;
  NEW.cancelled_at := NULL;
  NEW.proof_photo_url := NULL;
  NEW.proof_signature_url := NULL;
  NEW.admin_notes := NULL;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.enforce_order_totals_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  c public.coupons%ROWTYPE;
BEGIN
  IF auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  -- Server recomputes every money column from order_items via
  -- recompute_order_totals; client-supplied amounts are always discarded.
  NEW.subtotal := 0;
  NEW.delivery_fee := 0;
  NEW.platform_fee := 0;
  NEW.taxes := 0;
  NEW.total := 0;

  -- Discount must be justified by a real, active coupon.
  IF NEW.coupon_code IS NULL OR btrim(NEW.coupon_code) = '' THEN
    NEW.coupon_code := NULL;
    NEW.discount := 0;
  ELSE
    SELECT * INTO c FROM public.coupons
      WHERE upper(code) = upper(btrim(NEW.coupon_code))
      LIMIT 1;
    IF NOT FOUND
       OR c.is_active = false
       OR (c.starts_at IS NOT NULL AND c.starts_at > now())
       OR (c.expires_at IS NOT NULL AND c.expires_at < now())
       OR (c.max_uses IS NOT NULL AND COALESCE(c.uses_count,0) >= c.max_uses) THEN
      NEW.coupon_code := NULL;
      NEW.discount := 0;
    ELSE
      NEW.coupon_code := upper(btrim(NEW.coupon_code));
      NEW.discount := 0;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;