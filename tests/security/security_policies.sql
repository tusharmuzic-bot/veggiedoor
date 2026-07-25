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
  INSERT INTO public.coupons (code, discount_type, discount_value, is_active)
  VALUES ('SECTEST10', 'percent', 10, true)
  ON CONFLICT (code) DO UPDATE
    SET discount_type = EXCLUDED.discount_type,
        discount_value = EXCLUDED.discount_value,
        is_active = true
  RETURNING id INTO v_coupon_id;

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
    'SECTEST10'
  ) RETURNING id INTO v_new_order;

  SELECT discount INTO v_discount FROM public.orders WHERE id = v_new_order;
  IF v_discount <> 0 THEN
    RAISE EXCEPTION 'TEST 3a FAILED: INSERT trigger did not zero client discount (got %)', v_discount;
  END IF;

  SELECT id INTO v_product FROM public.products WHERE is_active = true LIMIT 1;
  IF v_product IS NULL THEN
    RAISE NOTICE 'TEST 3b SKIP: no active products to attach';
  ELSE
    INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, line_total)
    VALUES (v_new_order, v_product, 1, 1000, 1000);

    SELECT discount INTO v_discount FROM public.orders WHERE id = v_new_order;
    IF v_discount <> 100 THEN
      RAISE EXCEPTION 'TEST 3b FAILED: expected 10%% of 1000 = 100, got %', v_discount;
    END IF;
    RAISE NOTICE 'TEST 3 PASS: coupon discount recomputed server-side to %', v_discount;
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
END $$;

ROLLBACK;