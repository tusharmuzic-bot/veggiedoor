CREATE OR REPLACE FUNCTION public.recompute_order_totals(_order_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_subtotal numeric(10,2);
  v_settings jsonb;
  v_fee numeric(10,2) := 0;
  v_free_min numeric(10,2) := 0;
  v_code text;
  v_discount numeric(10,2) := 0;
  v_total numeric(10,2);
  c public.coupons%ROWTYPE;
  v_is_admin boolean := false;
  v_manual_discount numeric(10,2);
BEGIN
  SELECT COALESCE(SUM(line_total), 0) INTO v_subtotal
    FROM public.order_items WHERE order_id = _order_id;

  SELECT value INTO v_settings FROM public.site_settings WHERE key = 'general';
  IF v_settings IS NOT NULL THEN
    v_fee := COALESCE((v_settings->>'delivery_fee')::numeric, 0);
    v_free_min := COALESCE((v_settings->>'free_delivery_min')::numeric, 0);
  END IF;
  IF v_free_min > 0 AND v_subtotal >= v_free_min THEN v_fee := 0; END IF;

  SELECT coupon_code, discount INTO v_code, v_manual_discount FROM public.orders WHERE id = _order_id;
  v_is_admin := auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::app_role);

  IF v_is_admin THEN
    v_discount := LEAST(GREATEST(COALESCE(v_manual_discount,0), 0), v_subtotal);
  ELSIF v_code IS NOT NULL THEN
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
      ELSE
        v_discount := 0;
      END IF;
      v_discount := LEAST(GREATEST(v_discount, 0), v_subtotal);
    ELSE
      v_discount := 0;
    END IF;
  ELSE
    v_discount := 0;
  END IF;

  v_total := GREATEST(v_subtotal + v_fee - v_discount, 0);

  UPDATE public.orders
     SET subtotal = v_subtotal,
         delivery_fee = v_fee,
         discount = v_discount,
         total = v_total
   WHERE id = _order_id;
END;
$function$;