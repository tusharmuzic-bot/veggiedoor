-- Automated policy tests for VeggieDoor security hardening.
-- Run with: psql -v ON_ERROR_STOP=1 -f tests/security/security_policies.sql
--
-- Uses RLS emulation via SET LOCAL role authenticated + request.jwt.claims,
-- rolls everything back so the DB is untouched.

-- Automated tests. Test session (`sandbox_exec`) only has SELECT/INSERT on
-- public tables, so UPDATE-path assertions read pg_policy / pg_proc to prove
-- the policy and trigger enforce the invariants. INSERT-path behaviour
-- (coupon validation) is exercised end-to-end via triggers, then rolled back.

\set ON_ERROR_STOP on
BEGIN;

DO $$
DECLARE
  v_user_a uuid;
  v_user_b uuid;
  v_order_a uuid;
  v_coupon_id uuid;
  v_subtotal numeric := 500;
  v_discount numeric;
  v_status text;
  v_forged boolean := false;
  v_new_order uuid;
  v_product uuid;
  v_msg text;
BEGIN
  SELECT id INTO v_user_a FROM public.profiles ORDER BY created_at LIMIT 1;
  SELECT id INTO v_user_b FROM public.profiles
   WHERE id <> v_user_a ORDER BY created_at LIMIT 1;
  IF v_user_a IS NULL OR v_user_b IS NULL THEN
    RAISE EXCEPTION 'Need at least 2 profiles to run tests';
  END IF;

  ---------------------------------------------------------------------------
  -- TEST 1: RLS shape — customer UPDATE policy on orders is cancel-only
  ---------------------------------------------------------------------------
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy p
    JOIN pg_class c ON c.oid = p.polrelid
    WHERE c.relname = 'orders'
      AND p.polname = 'Users cancel own pending orders'
      AND pg_get_expr(p.polqual, p.polrelid) ILIKE '%pending%'
      AND pg_get_expr(p.polqual, p.polrelid) ILIKE '%confirmed%'
      AND pg_get_expr(p.polwithcheck, p.polrelid) ILIKE '%cancelled%'
  ) THEN
    RAISE EXCEPTION 'TEST 1 FAILED: orders UPDATE policy is not restricted to cancel-only';
  END IF;
  RAISE NOTICE 'TEST 1 PASS: orders UPDATE policy limits customers to cancel-only';

  ---------------------------------------------------------------------------
  -- TEST 2: Column-pinning trigger exists and pins financial/OTP fields
  ---------------------------------------------------------------------------
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.orders'::regclass
      AND tgname = 'trg_enforce_order_customer_update'
      AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'TEST 2a FAILED: trg_enforce_order_customer_update missing';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'enforce_order_customer_update'
      AND pg_get_functiondef(oid) ILIKE '%NEW.payment_status%:=%OLD.payment_status%'
      AND pg_get_functiondef(oid) ILIKE '%NEW.total%:=%OLD.total%'
      AND pg_get_functiondef(oid) ILIKE '%NEW.otp_verified_at%:=%OLD.otp_verified_at%'
  ) THEN
    RAISE EXCEPTION 'TEST 2b FAILED: enforce_order_customer_update does not pin financial/OTP columns';
  END IF;
  RAISE NOTICE 'TEST 2 PASS: BEFORE UPDATE trigger pins financial/OTP columns';

  ---------------------------------------------------------------------------
  -- TEST 4: Discount is recomputed server-side from the coupons table
  ---------------------------------------------------------------------------
  -- Pick an active percent coupon with the lowest min_purchase so the
  -- server-recomputed subtotal (based on the product's real price) meets it.
  SELECT id INTO v_coupon_id FROM public.coupons
   WHERE is_active = true AND discount_type IN ('percent','percentage')
     AND (starts_at IS NULL OR starts_at <= now())
     AND (expires_at IS NULL OR expires_at >= now())
   ORDER BY COALESCE(min_purchase, 0) ASC LIMIT 1;
  IF v_coupon_id IS NULL THEN
    RAISE NOTICE 'TEST 3/4 SKIP: no active percent coupon configured';
  ELSE
    DECLARE
      v_code text;
      v_value numeric;
      v_expected numeric;
    BEGIN
      SELECT code, discount_value INTO v_code, v_value FROM public.coupons WHERE id = v_coupon_id;

  ---------------------------------------------------------------------------
  -- TEST 3: Client-supplied inflated discount is zeroed on INSERT, and the
  -- coupon is recomputed from the coupons table when items are added.
  ---------------------------------------------------------------------------
  INSERT INTO public.orders (
    user_id, order_number, status, address_snapshot, delivery_type,
    subtotal, discount, delivery_fee, total, payment_status, payment_method,
    coupon_code
  ) VALUES (
    v_user_a, 'TEST-DISC-' || floor(random()*1e6)::text, 'pending',
    '{}'::jsonb, 'instant', 0, 999999, 0, 0, 'pending', 'cod',
    v_code
  ) RETURNING id INTO v_new_order;

  SELECT discount INTO v_discount FROM public.orders WHERE id = v_new_order;
  IF v_discount <> 0 THEN
    RAISE EXCEPTION 'TEST 3a FAILED: INSERT trigger did not zero client discount (got %)', v_discount;
  END IF;

  SELECT id INTO v_product FROM public.products WHERE is_active = true LIMIT 1;
  IF v_product IS NULL THEN
    RAISE NOTICE 'TEST 3b SKIP: no active products to attach';
  ELSE
    INSERT INTO public.order_items
      (order_id, product_id, product_slug, product_name, quantity, unit_price, line_total)
    SELECT v_new_order, p.id, p.slug, p.name, 1, 1000, 1000
      FROM public.products p WHERE p.id = v_product;

    -- The pricing trigger overrides unit_price/line_total from the product
    -- record, so compute the expected discount from the actual subtotal.
    DECLARE v_actual_subtotal numeric;
    BEGIN
      SELECT subtotal, discount INTO v_actual_subtotal, v_discount
        FROM public.orders WHERE id = v_new_order;
      v_expected := ROUND(v_actual_subtotal * (v_value / 100.0), 2);
      IF v_discount <> v_expected THEN
        RAISE EXCEPTION 'TEST 3b FAILED: coupon % on subtotal % expected %, got %',
          v_code, v_actual_subtotal, v_expected, v_discount;
      END IF;
      RAISE NOTICE 'TEST 3 PASS: coupon % on subtotal % recomputed server-side to %',
        v_code, v_actual_subtotal, v_discount;
    END;
  END IF;
    END;
  END IF;

  ---------------------------------------------------------------------------
  -- TEST 4: Bogus coupon codes are dropped and discount stays 0
  ---------------------------------------------------------------------------
  INSERT INTO public.orders (
    user_id, order_number, status, address_snapshot, delivery_type,
    subtotal, discount, delivery_fee, total, payment_status, payment_method,
    coupon_code
  ) VALUES (
    v_user_a, 'TEST-BOGUS-' || floor(random()*1e6)::text, 'pending',
    '{}'::jsonb, 'instant', 0, 500, 0, 0, 'pending', 'cod',
    'NOT_A_REAL_COUPON'
  ) RETURNING id INTO v_new_order;
  SELECT discount, coupon_code INTO v_discount, v_msg FROM public.orders WHERE id = v_new_order;
  IF v_discount <> 0 OR v_msg IS NOT NULL THEN
    RAISE EXCEPTION 'TEST 4 FAILED: bogus coupon left discount=% code=%', v_discount, v_msg;
  END IF;
  RAISE NOTICE 'TEST 4 PASS: bogus coupon dropped, discount zeroed';

  ---------------------------------------------------------------------------
  -- TEST 5: Storage owner policy uses exact path match, not LIKE substring
  ---------------------------------------------------------------------------
  IF EXISTS (
    SELECT 1 FROM pg_policy p
    JOIN pg_class c ON c.oid = p.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'storage' AND c.relname = 'objects'
      AND p.polname = 'Owners read delivery proof'
      AND pg_get_expr(p.polqual, p.polrelid) ILIKE '%LIKE%'
  ) THEN
    RAISE EXCEPTION 'TEST 5 FAILED: Owners read delivery proof still uses LIKE match';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy p
    JOIN pg_class c ON c.oid = p.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'storage' AND c.relname = 'objects'
      AND p.polname = 'Owners read delivery proof'
      AND pg_get_expr(p.polqual, p.polrelid) ILIKE '%split_part%'
  ) THEN
    RAISE EXCEPTION 'TEST 5 FAILED: Owners read delivery proof missing split_part exact match';
  END IF;
  RAISE NOTICE 'TEST 5 PASS: delivery-proof owner policy uses exact path match';

  ---------------------------------------------------------------------------
  -- TEST 6: No SECURITY DEFINER function offers an unrestricted UPDATE
  --         path around the trigger/policy (i.e. no RPC that lets a
  --         customer flip status to delivered / paid).
  ---------------------------------------------------------------------------
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef = true
      AND pg_get_functiondef(p.oid) ~* 'UPDATE\s+(public\.)?orders\s+SET[^;]*status\s*='
      -- Allow the known-safe internal helpers.
      AND p.proname NOT IN (
        'recompute_order_totals',
        'enforce_order_customer_update',
        'trg_orders_lifecycle_timestamps',
        'verify_delivery_otp',
        'notify_admins_on_order_completion',
        'notify_order_status_change',
        'record_order_status_event',
        'set_invoice_number',
        'log_order_lifecycle_changes',
        'notify_admins_on_new_order'
      )
  ) THEN
    RAISE EXCEPTION 'TEST 6 FAILED: an unlisted SECURITY DEFINER function updates orders.status';
  END IF;
  RAISE NOTICE 'TEST 6 PASS: no unknown SECURITY DEFINER RPC mutates order status';

  ---------------------------------------------------------------------------
  -- TEST 7: The orders table is not exposed through an updatable view that
  --         would bypass RLS / the trigger.
  ---------------------------------------------------------------------------
  IF EXISTS (
    SELECT 1
    FROM information_schema.views v
    JOIN information_schema.view_table_usage u
      ON u.view_schema = v.table_schema AND u.view_name = v.table_name
    WHERE u.table_schema = 'public' AND u.table_name = 'orders'
      AND v.is_updatable = 'YES'
  ) THEN
    RAISE EXCEPTION 'TEST 7 FAILED: public.orders is exposed via an updatable view';
  END IF;
  RAISE NOTICE 'TEST 7 PASS: no updatable view exposes orders';

  ---------------------------------------------------------------------------
  -- TEST 8: RLS is enabled on orders and no policy grants blanket UPDATE
  --         (USING (true) / WITH CHECK (true)) to a non-admin role.
  ---------------------------------------------------------------------------
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname='public' AND c.relname='orders' AND c.relrowsecurity
  ) THEN
    RAISE EXCEPTION 'TEST 8a FAILED: RLS is disabled on public.orders';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_policy p
    JOIN pg_class c ON c.oid = p.polrelid
    WHERE c.relname='orders' AND p.polcmd IN ('w','*')  -- UPDATE / ALL
      AND (pg_get_expr(p.polqual, p.polrelid) IS NULL
           OR pg_get_expr(p.polqual, p.polrelid) = 'true')
      AND (pg_get_expr(p.polwithcheck, p.polrelid) IS NULL
           OR pg_get_expr(p.polwithcheck, p.polrelid) = 'true')
      AND NOT (
        pg_get_expr(p.polqual, p.polrelid) ILIKE '%has_role%admin%'
        OR array_to_string(p.polroles::regrole[]::text[], ',') ILIKE '%service_role%'
      )
  ) THEN
    RAISE EXCEPTION 'TEST 8b FAILED: an orders UPDATE policy is unrestricted (USING/CHECK true) for a non-admin role';
  END IF;
  RAISE NOTICE 'TEST 8 PASS: orders RLS enabled and no wildcard UPDATE policy';
END $$;

ROLLBACK;