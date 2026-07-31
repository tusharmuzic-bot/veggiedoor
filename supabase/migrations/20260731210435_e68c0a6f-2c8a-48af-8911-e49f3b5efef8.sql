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

  -- Trusted internal recompute (security-definer pricing function).
  IF current_setting('app.totals_recompute', true) = '1' THEN
    RETURN NEW;
  END IF;

  IF public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'cannot change order owner';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT (OLD.status IN ('pending','confirmed') AND NEW.status = 'cancelled') THEN
      RAISE EXCEPTION 'customers may only cancel a pending or confirmed order';
    END IF;
  END IF;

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
  NEW.delivery_type     := OLD.delivery_type;
  NEW.delivery_otp      := OLD.delivery_otp;
  NEW.otp_expires_at    := OLD.otp_expires_at;
  NEW.otp_attempts      := OLD.otp_attempts;
  NEW.otp_locked_until  := OLD.otp_locked_until;
  NEW.otp_verified_at   := OLD.otp_verified_at;
  NEW.proof_photo_url   := OLD.proof_photo_url;
  NEW.driver_name       := OLD.driver_name;
  NEW.driver_phone      := OLD.driver_phone;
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

CREATE OR REPLACE FUNCTION public.recompute_order_totals(_order_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  free_threshold constant numeric := 499;
  base_delivery  constant numeric := 39;
  platform       constant numeric := 9;
  tax_rate       constant numeric := 0.05;
  v_subtotal numeric(10,2);
  v_fee numeric(10,2) := 0;
  v_platform numeric(10,2) := 0;
  v_taxes numeric(10,2) := 0;
  v_code text;
  v_discount numeric(10,2) := 0;
  v_total numeric(10,2);
  c public.coupons%ROWTYPE;
  v_is_admin boolean := false;
  v_manual_discount numeric(10,2);
BEGIN
  SELECT ROUND(COALESCE(SUM(line_total), 0)) INTO v_subtotal
    FROM public.order_items WHERE order_id = _order_id;

  IF v_subtotal > 0 THEN
    v_fee := CASE WHEN v_subtotal >= free_threshold THEN 0 ELSE base_delivery END;
    v_platform := platform;
  END IF;
  v_taxes := ROUND(v_subtotal * tax_rate);

  SELECT coupon_code, discount INTO v_code, v_manual_discount FROM public.orders WHERE id = _order_id;
  v_is_admin := auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::app_role);

  IF v_is_admin THEN
    v_discount := LEAST(GREATEST(COALESCE(v_manual_discount,0), 0), v_subtotal);
  ELSIF v_code IS NOT NULL THEN
    -- Built-in storefront coupons (kept in sync with src/lib/pricing.ts).
    IF upper(v_code) = 'FRESH10' THEN
      v_discount := ROUND(v_subtotal * 0.10);
    ELSIF upper(v_code) = 'VEGGIE20' THEN
      v_discount := ROUND(v_subtotal * 0.20);
    ELSIF upper(v_code) = 'HARVEST50' THEN
      v_discount := ROUND(v_subtotal * 0.05);
    ELSE
      SELECT * INTO c FROM public.coupons WHERE upper(code) = upper(v_code) LIMIT 1;
      IF FOUND
         AND c.is_active
         AND (c.starts_at IS NULL OR c.starts_at <= now())
         AND (c.expires_at IS NULL OR c.expires_at >= now())
         AND (c.max_uses IS NULL OR COALESCE(c.uses_count,0) < c.max_uses)
         AND (c.min_purchase IS NULL OR v_subtotal >= c.min_purchase) THEN
        IF c.discount_type IN ('percent','percentage') THEN
          v_discount := ROUND(v_subtotal * (COALESCE(c.discount_value,0) / 100.0), 2);
        ELSIF c.discount_type = 'fixed' THEN
          v_discount := COALESCE(c.discount_value, 0);
        END IF;
      END IF;
    END IF;
    v_discount := LEAST(GREATEST(v_discount, 0), v_subtotal);
  END IF;

  v_total := GREATEST(v_subtotal + v_fee + v_platform + v_taxes - v_discount, 0);

  PERFORM set_config('app.totals_recompute', '1', true);
  UPDATE public.orders
     SET subtotal = v_subtotal,
         delivery_fee = v_fee,
         platform_fee = v_platform,
         taxes = v_taxes,
         discount = v_discount,
         total = v_total
   WHERE id = _order_id;
  PERFORM set_config('app.totals_recompute', '0', true);
END;
$function$;