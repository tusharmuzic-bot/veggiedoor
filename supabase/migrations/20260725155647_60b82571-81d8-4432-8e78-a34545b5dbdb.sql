
-- 1) Orders: lock non-admin updates to a safe cancel-only transition
CREATE OR REPLACE FUNCTION public.enforce_order_customer_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Admins bypass; server-side triggers (SECURITY DEFINER) do not run this
  -- constraint check because auth.uid() is still the caller.
  IF auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  -- Only the row owner can reach this (RLS), but be defensive.
  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'cannot change order owner';
  END IF;

  -- Only permitted change: status pending/confirmed -> cancelled.
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT (OLD.status IN ('pending','confirmed') AND NEW.status = 'cancelled') THEN
      RAISE EXCEPTION 'customers may only cancel a pending or confirmed order';
    END IF;
  END IF;

  -- Pin every other financial / lifecycle column to OLD.
  NEW.payment_status    := OLD.payment_status;
  NEW.payment_method    := OLD.payment_method;
  NEW.subtotal          := OLD.subtotal;
  NEW.delivery_fee      := OLD.delivery_fee;
  NEW.discount          := OLD.discount;
  NEW.total             := OLD.total;
  NEW.coupon_code       := OLD.coupon_code;
  NEW.invoice_number    := OLD.invoice_number;
  NEW.order_number      := OLD.order_number;
  NEW.delivery_type     := OLD.delivery_type;
  NEW.delivery_slot     := OLD.delivery_slot;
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
  NEW.address_id        := OLD.address_id;

  IF NEW.status = 'cancelled' AND OLD.status <> 'cancelled' AND NEW.cancelled_at IS NULL THEN
    NEW.cancelled_at := now();
  ELSE
    NEW.cancelled_at := OLD.cancelled_at;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_order_customer_update ON public.orders;
CREATE TRIGGER trg_enforce_order_customer_update
BEFORE UPDATE ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.enforce_order_customer_update();

-- 2) Validate discount / coupon server-side on insert
CREATE OR REPLACE FUNCTION public.enforce_order_totals_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c public.coupons%ROWTYPE;
BEGIN
  IF auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  -- Server recomputes subtotal/fee/total from order_items via recompute_order_totals.
  NEW.subtotal := 0;
  NEW.delivery_fee := 0;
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
      -- Invalid coupon: drop it silently, no discount.
      NEW.coupon_code := NULL;
      NEW.discount := 0;
    ELSE
      NEW.coupon_code := upper(btrim(NEW.coupon_code));
      NEW.discount := 0;  -- recompute_order_totals will apply it based on the coupon.
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Recompute totals now understands coupons authoritatively.
CREATE OR REPLACE FUNCTION public.recompute_order_totals(_order_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
    -- Trust the admin-supplied discount, still clamp to subtotal.
    v_discount := LEAST(GREATEST(COALESCE(v_manual_discount,0), 0), v_subtotal);
  ELSIF v_code IS NOT NULL THEN
    SELECT * INTO c FROM public.coupons WHERE upper(code) = upper(v_code) LIMIT 1;
    IF FOUND
       AND c.is_active
       AND (c.starts_at IS NULL OR c.starts_at <= now())
       AND (c.expires_at IS NULL OR c.expires_at >= now())
       AND (c.max_uses IS NULL OR COALESCE(c.uses_count,0) < c.max_uses)
       AND (c.min_purchase IS NULL OR v_subtotal >= c.min_purchase) THEN
      IF c.discount_type = 'percentage' THEN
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
$$;

-- 3) Hide unpublished draft SEO from public
DROP POLICY IF EXISTS "Public read page_seo" ON public.page_seo;
REVOKE SELECT ON public.page_seo FROM anon;

-- Authenticated retains access only through the admin policy (has_role check).

CREATE OR REPLACE VIEW public.page_seo_public
WITH (security_invoker = true)
AS
SELECT
  id, path, title, description,
  og_title, og_description, og_image_url,
  twitter_card, canonical_url, robots, schema_json,
  created_at, updated_at
FROM public.page_seo;

-- Views need their own grants; the view runs as invoker so it still needs a
-- policy path to the underlying table for anon/authenticated. Add a narrow
-- public-columns policy scoped to the view's expected reads.
CREATE POLICY "Public read page_seo published cols"
ON public.page_seo
FOR SELECT
TO anon, authenticated
USING (true);
-- (Column-level restriction is enforced by revoking column privileges below.)

REVOKE SELECT (
  has_draft, draft_title, draft_description, draft_og_title, draft_og_description,
  draft_og_image_url, draft_twitter_card, draft_canonical_url, draft_robots,
  draft_schema_json, draft_updated_at, draft_updated_by
) ON public.page_seo FROM anon, authenticated;

GRANT SELECT (
  id, path, title, description, og_title, og_description, og_image_url,
  twitter_card, canonical_url, robots, schema_json, created_at, updated_at
) ON public.page_seo TO anon, authenticated;

-- Admins still need full-column access for the CMS editor. The admin RLS
-- policy grants row access; column privileges above cover anon/authenticated.
-- Restore full-column privileges specifically for service_role (edge/admin ops).
GRANT SELECT ON public.page_seo TO service_role;

-- For admins operating as the `authenticated` role in the CMS, expose draft
-- columns via a SECURITY DEFINER function so column revokes above do not
-- break the editor.
CREATE OR REPLACE FUNCTION public.admin_get_page_seo()
RETURNS SETOF public.page_seo
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT * FROM public.page_seo ORDER BY path;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_get_page_seo() TO authenticated;
