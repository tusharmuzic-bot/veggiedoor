CREATE TABLE IF NOT EXISTS public.pricing_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  delivery_enabled boolean NOT NULL DEFAULT true,
  delivery_fee numeric(10,2) NOT NULL DEFAULT 39,
  express_delivery_fee numeric(10,2) NOT NULL DEFAULT 59,
  free_delivery_threshold numeric(10,2) NOT NULL DEFAULT 499,
  platform_fee_enabled boolean NOT NULL DEFAULT true,
  platform_fee_type text NOT NULL DEFAULT 'fixed' CHECK (platform_fee_type IN ('fixed','percent')),
  platform_fee_value numeric(10,2) NOT NULL DEFAULT 9,
  platform_fee_min numeric(10,2) NOT NULL DEFAULT 0,
  platform_fee_max numeric(10,2),
  tax_enabled boolean NOT NULL DEFAULT true,
  tax_rate numeric(6,4) NOT NULL DEFAULT 0.05,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.pricing_settings TO anon;
GRANT SELECT, INSERT, UPDATE ON public.pricing_settings TO authenticated;
GRANT ALL ON public.pricing_settings TO service_role;

ALTER TABLE public.pricing_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pricing_settings_public_read" ON public.pricing_settings;
CREATE POLICY "pricing_settings_public_read" ON public.pricing_settings
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "pricing_settings_admin_insert" ON public.pricing_settings;
CREATE POLICY "pricing_settings_admin_insert" ON public.pricing_settings
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role));

DROP POLICY IF EXISTS "pricing_settings_admin_update" ON public.pricing_settings;
CREATE POLICY "pricing_settings_admin_update" ON public.pricing_settings
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role));

DROP TRIGGER IF EXISTS update_pricing_settings_updated_at ON public.pricing_settings;
CREATE TRIGGER update_pricing_settings_updated_at
  BEFORE UPDATE ON public.pricing_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.pricing_settings (id) VALUES (true) ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.coupons
  ADD COLUMN IF NOT EXISTS max_discount numeric(10,2),
  ADD COLUMN IF NOT EXISTS per_user_limit integer,
  ADD COLUMN IF NOT EXISTS free_delivery boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS product_slugs text[],
  ADD COLUMN IF NOT EXISTS category_slugs text[];

-- Server-side coupon validation. Returns the discount the SERVER computes,
-- never a client-supplied amount.
CREATE OR REPLACE FUNCTION public.validate_coupon(
  _code text,
  _subtotal numeric,
  _user_id uuid DEFAULT NULL,
  _eligible_subtotal numeric DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c public.coupons%ROWTYPE;
  base numeric := GREATEST(COALESCE(_eligible_subtotal, _subtotal, 0), 0);
  sub numeric := GREATEST(COALESCE(_subtotal, 0), 0);
  used integer := 0;
  d numeric := 0;
BEGIN
  IF _code IS NULL OR btrim(_code) = '' THEN
    RETURN jsonb_build_object('valid', false, 'discount', 0, 'free_delivery', false, 'reason', 'No coupon applied');
  END IF;

  SELECT * INTO c FROM public.coupons WHERE upper(code) = upper(btrim(_code)) LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'discount', 0, 'free_delivery', false, 'reason', 'This coupon code does not exist');
  END IF;
  IF c.is_active IS NOT TRUE THEN
    RETURN jsonb_build_object('valid', false, 'discount', 0, 'free_delivery', false, 'reason', 'This coupon is no longer active');
  END IF;
  IF c.starts_at IS NOT NULL AND c.starts_at > now() THEN
    RETURN jsonb_build_object('valid', false, 'discount', 0, 'free_delivery', false, 'reason', 'This coupon is not valid yet');
  END IF;
  IF c.expires_at IS NOT NULL AND c.expires_at < now() THEN
    RETURN jsonb_build_object('valid', false, 'discount', 0, 'free_delivery', false, 'reason', 'This coupon has expired');
  END IF;
  IF c.min_purchase IS NOT NULL AND sub < c.min_purchase THEN
    RETURN jsonb_build_object('valid', false, 'discount', 0, 'free_delivery', false,
      'reason', 'Add items worth at least ' || to_char(c.min_purchase, 'FM999999') || ' to use this coupon');
  END IF;
  IF c.max_uses IS NOT NULL AND COALESCE(c.uses_count, 0) >= c.max_uses THEN
    RETURN jsonb_build_object('valid', false, 'discount', 0, 'free_delivery', false, 'reason', 'This coupon has reached its usage limit');
  END IF;
  IF c.per_user_limit IS NOT NULL AND _user_id IS NOT NULL THEN
    SELECT count(*) INTO used FROM public.coupon_redemptions r
      WHERE r.coupon_id = c.id AND r.user_id = _user_id;
    IF used >= c.per_user_limit THEN
      RETURN jsonb_build_object('valid', false, 'discount', 0, 'free_delivery', false, 'reason', 'You have already used this coupon');
    END IF;
  END IF;

  IF c.discount_type IN ('percent','percentage') THEN
    d := ROUND(base * (COALESCE(c.discount_value, 0) / 100.0));
  ELSE
    d := ROUND(COALESCE(c.discount_value, 0));
  END IF;
  IF c.max_discount IS NOT NULL THEN
    d := LEAST(d, c.max_discount);
  END IF;
  -- Discount can never exceed the product subtotal: fees are never discounted.
  d := LEAST(GREATEST(d, 0), base);

  RETURN jsonb_build_object(
    'valid', true,
    'code', upper(c.code),
    'discount', d,
    'free_delivery', COALESCE(c.free_delivery, false),
    'label', COALESCE(c.description, ''),
    'reason', ''
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.validate_coupon(text, numeric, uuid, numeric) TO anon, authenticated, service_role;

-- Totals now come from admin-controlled pricing settings, and paid orders
-- keep the snapshot they were charged with.
CREATE OR REPLACE FUNCTION public.recompute_order_totals(_order_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s public.pricing_settings%ROWTYPE;
  v_subtotal numeric(10,2);
  v_fee numeric(10,2) := 0;
  v_platform numeric(10,2) := 0;
  v_taxes numeric(10,2) := 0;
  v_code text;
  v_discount numeric(10,2) := 0;
  v_total numeric(10,2);
  v_is_admin boolean := false;
  v_manual_discount numeric(10,2);
  v_user uuid;
  v_delivery_type text;
  v_paid text;
  v_coupon jsonb;
BEGIN
  SELECT payment_status, coupon_code, discount, user_id, delivery_type
    INTO v_paid, v_code, v_manual_discount, v_user, v_delivery_type
    FROM public.orders WHERE id = _order_id;

  -- Historical integrity: never reprice an order that has been paid.
  IF v_paid = 'paid' THEN
    RETURN;
  END IF;

  SELECT * INTO s FROM public.pricing_settings WHERE id = true;

  SELECT ROUND(COALESCE(SUM(line_total), 0)) INTO v_subtotal
    FROM public.order_items WHERE order_id = _order_id;

  v_is_admin := auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::app_role);

  IF v_code IS NOT NULL AND btrim(v_code) <> '' THEN
    v_coupon := public.validate_coupon(v_code, v_subtotal, v_user, v_subtotal);
  ELSE
    v_coupon := NULL;
  END IF;

  IF v_subtotal > 0 AND COALESCE(s.delivery_enabled, true) THEN
    IF v_subtotal >= COALESCE(s.free_delivery_threshold, 499)
       OR COALESCE((v_coupon->>'free_delivery')::boolean, false) THEN
      v_fee := 0;
    ELSIF v_delivery_type IN ('instant','express') THEN
      v_fee := COALESCE(s.express_delivery_fee, s.delivery_fee, 39);
    ELSE
      v_fee := COALESCE(s.delivery_fee, 39);
    END IF;
  END IF;

  IF v_subtotal > 0 AND COALESCE(s.platform_fee_enabled, true) THEN
    IF COALESCE(s.platform_fee_type, 'fixed') = 'percent' THEN
      v_platform := ROUND(v_subtotal * (COALESCE(s.platform_fee_value, 0) / 100.0));
      v_platform := GREATEST(v_platform, COALESCE(s.platform_fee_min, 0));
      IF s.platform_fee_max IS NOT NULL THEN
        v_platform := LEAST(v_platform, s.platform_fee_max);
      END IF;
    ELSE
      v_platform := COALESCE(s.platform_fee_value, 0);
    END IF;
  END IF;

  IF COALESCE(s.tax_enabled, true) THEN
    v_taxes := ROUND(v_subtotal * COALESCE(s.tax_rate, 0));
  END IF;

  IF v_is_admin THEN
    v_discount := LEAST(GREATEST(COALESCE(v_manual_discount, 0), 0), v_subtotal);
  ELSIF v_coupon IS NOT NULL AND COALESCE((v_coupon->>'valid')::boolean, false) THEN
    v_discount := LEAST(GREATEST(COALESCE((v_coupon->>'discount')::numeric, 0), 0), v_subtotal);
  ELSE
    v_discount := 0;
    IF v_coupon IS NOT NULL THEN
      v_code := NULL;
    END IF;
  END IF;

  -- Discount applies to the product subtotal only; fees and taxes are added after.
  v_total := GREATEST(v_subtotal - v_discount, 0) + v_fee + v_platform + v_taxes;

  PERFORM set_config('app.totals_recompute', '1', true);
  UPDATE public.orders
     SET subtotal = v_subtotal,
         delivery_fee = v_fee,
         platform_fee = v_platform,
         taxes = v_taxes,
         discount = v_discount,
         coupon_code = v_code,
         total = v_total
   WHERE id = _order_id;
  PERFORM set_config('app.totals_recompute', '0', true);
END;
$$;