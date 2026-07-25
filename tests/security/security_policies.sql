-- Automated policy tests for VeggieDoor security hardening.
-- Run with: psql -v ON_ERROR_STOP=1 -f tests/security/security_policies.sql
--
-- Uses RLS emulation via SET LOCAL role authenticated + request.jwt.claims,
-- rolls everything back so the DB is untouched.

-- Automated tests. We can't switch to the `authenticated` DB role from a
-- non-superuser psql session, so RLS-shape assertions read pg_policy and
-- behavioural assertions rely on the BEFORE UPDATE trigger
-- `trg_enforce_order_customer_update` (which enforces the same invariants
-- as the policy, and fires for non-admin sessions — our test session has
-- auth.uid() = NULL so has_role(...,'admin') is false).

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

  -- Baseline: pending order for user A
  INSERT INTO public.orders (
    user_id, order_number, status, address_snapshot, delivery_type,
    subtotal, discount, delivery_fee, total, payment_status, payment_method
  ) VALUES (
    v_user_a, 'TEST-A-' || floor(random()*1e6)::text, 'pending',
    '{}'::jsonb, 'instant', v_subtotal, 0, 0, v_subtotal, 'pending', 'cod'
  ) RETURNING id INTO v_order_a;

  ---------------------------------------------------------------------------
  -- TEST 1: BEFORE UPDATE trigger rejects an illegal status transition
  ---------------------------------------------------------------------------
  BEGIN
    UPDATE public.orders SET status = 'delivered' WHERE id = v_order_a;
    v_forged := true;
  EXCEPTION WHEN OTHERS THEN
    v_forged := false;
    GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT;
  END;
  IF v_forged THEN
    RAISE EXCEPTION 'TEST 1 FAILED: illegal pending->delivered transition allowed';
  END IF;
  RAISE NOTICE 'TEST 1 PASS: illegal transition blocked (%)', v_msg;

  ---------------------------------------------------------------------------
  -- TEST 2: financial/OTP columns are pinned when a customer cancels
  ---------------------------------------------------------------------------
  UPDATE public.orders
     SET status = 'cancelled',
         payment_status = 'paid',       -- attempt to forge
         discount = 999999,             -- attempt to forge
         total = 0,                     -- attempt to forge
         otp_verified_at = now()        -- attempt to forge
   WHERE id = v_order_a;

  SELECT status INTO v_status FROM public.orders WHERE id = v_order_a;
  IF v_status <> 'cancelled' THEN
    RAISE EXCEPTION 'TEST 2a FAILED: cancel did not persist (status=%)', v_status;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.orders
     WHERE id = v_order_a
       AND (payment_status = 'paid' OR discount <> 0 OR total = 0
            OR otp_verified_at IS NOT NULL)
  ) THEN
    RAISE EXCEPTION 'TEST 2b FAILED: forged columns leaked through cancel';
  END IF;
  RAISE NOTICE 'TEST 2 PASS: cancel worked and forged columns were pinned';

  ---------------------------------------------------------------------------
  -- TEST 3: RLS shape — Users cancel own pending orders is narrow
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
    RAISE EXCEPTION 'TEST 3 FAILED: orders UPDATE policy is not restricted to cancel-only';
  END IF;
  RAISE NOTICE 'TEST 3 PASS: orders UPDATE policy limits customers to cancel';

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

  -- Client supplies an inflated discount + a fake coupon; INSERT trigger
  -- must zero it and recompute later runs only when order_items change.
  INSERT INTO public.orders (
    user_id, order_number, status, address_snapshot, delivery_type,
    subtotal, discount, delivery_fee, total, payment_status, payment_method,
    coupon_code
  ) VALUES (
    v_user_a, 'TEST-DISC-' || floor(random()*1e6)::text, 'pending',
    '{}'::jsonb, 'instant', 0, 999999, 0, 0, 'pending', 'cod',
    'SECTEST10'
  ) RETURNING id INTO v_new_order;

  SELECT id INTO v_product FROM public.products WHERE is_active = true LIMIT 1;
  IF v_product IS NULL THEN
    RAISE NOTICE 'TEST 4 SKIP: no active products to attach';
  ELSE
    INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, line_total)
    VALUES (v_new_order, v_product, 1, 1000, 1000);

    SELECT discount INTO v_discount FROM public.orders WHERE id = v_new_order;
    IF v_discount <> 100 THEN
      RAISE EXCEPTION 'TEST 4 FAILED: expected 10%% of 1000 = 100, got %', v_discount;
    END IF;
    RAISE NOTICE 'TEST 4 PASS: coupon discount recomputed to %', v_discount;
  END IF;

  ---------------------------------------------------------------------------
  -- TEST 5: Bogus coupon codes get discount = 0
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
    RAISE EXCEPTION 'TEST 5 FAILED: bogus coupon left discount=% code=%', v_discount, v_msg;
  END IF;
  RAISE NOTICE 'TEST 5 PASS: bogus coupon dropped, discount zeroed';

  ---------------------------------------------------------------------------
  -- TEST 6: Storage owner policy uses exact path match, not LIKE substring
  ---------------------------------------------------------------------------
  IF EXISTS (
    SELECT 1 FROM pg_policy p
    JOIN pg_class c ON c.oid = p.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'storage' AND c.relname = 'objects'
      AND p.polname = 'Owners read delivery proof'
      AND pg_get_expr(p.polqual, p.polrelid) ILIKE '%LIKE%'
  ) THEN
    RAISE EXCEPTION 'TEST 6 FAILED: Owners read delivery proof still uses LIKE match';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy p
    JOIN pg_class c ON c.oid = p.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'storage' AND c.relname = 'objects'
      AND p.polname = 'Owners read delivery proof'
      AND pg_get_expr(p.polqual, p.polrelid) ILIKE '%split_part%'
  ) THEN
    RAISE EXCEPTION 'TEST 6 FAILED: Owners read delivery proof missing split_part exact match';
  END IF;
  RAISE NOTICE 'TEST 6 PASS: delivery-proof owner policy uses exact path match';
END $$;

ROLLBACK;