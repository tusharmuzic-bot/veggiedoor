-- Automated policy tests for VeggieDoor security hardening.
-- Run with: psql -v ON_ERROR_STOP=1 -f tests/security/security_policies.sql
--
-- Uses RLS emulation via SET LOCAL role authenticated + request.jwt.claims,
-- rolls everything back so the DB is untouched.

\set ON_ERROR_STOP on
BEGIN;

-- Helper: run a statement as a signed-in user with a given uid.
-- We can't create the auth.users row from a test, so seed one minimally.
DO $$
DECLARE
  v_user_a uuid := '11111111-1111-1111-1111-111111111111';
  v_user_b uuid := '22222222-2222-2222-2222-222222222222';
  v_order_a uuid;
  v_order_b uuid;
  v_coupon_id uuid;
  v_subtotal numeric := 500;
  v_discount numeric;
  v_status text;
  v_forged boolean := false;
  v_msg text;
BEGIN
  -- Seed two auth users (idempotent-ish inside a tx)
  INSERT INTO auth.users (id, email, aud, role, instance_id, email_confirmed_at)
  VALUES
    (v_user_a, 'test-a@veggiedoor.test', 'authenticated', 'authenticated',
     '00000000-0000-0000-0000-000000000000', now()),
    (v_user_b, 'test-b@veggiedoor.test', 'authenticated', 'authenticated',
     '00000000-0000-0000-0000-000000000000', now())
  ON CONFLICT (id) DO NOTHING;

  -- Baseline: create a pending order as user A (bypass RLS as superuser)
  INSERT INTO public.orders (
    user_id, order_number, status, address_snapshot, delivery_type,
    subtotal, discount, delivery_fee, total, payment_status, payment_method
  ) VALUES (
    v_user_a, 'TEST-A-' || floor(random()*1e6)::text, 'pending',
    '{}'::jsonb, 'instant', v_subtotal, 0, 0, v_subtotal, 'pending', 'cod'
  ) RETURNING id INTO v_order_a;

  INSERT INTO public.orders (
    user_id, order_number, status, address_snapshot, delivery_type,
    subtotal, discount, delivery_fee, total, payment_status, payment_method
  ) VALUES (
    v_user_b, 'TEST-B-' || floor(random()*1e6)::text, 'pending',
    '{}'::jsonb, 'instant', v_subtotal, 0, 0, v_subtotal, 'pending', 'cod'
  ) RETURNING id INTO v_order_b;

  ---------------------------------------------------------------------------
  -- TEST 1: A customer cannot forge payment_status/total/otp on their order
  ---------------------------------------------------------------------------
  SET LOCAL role authenticated;
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text, true);

  BEGIN
    UPDATE public.orders
       SET status = 'delivered',
           payment_status = 'paid',
           discount = subtotal,
           total = 0,
           otp_verified_at = now()
     WHERE id = v_order_a;
    v_forged := true;
  EXCEPTION WHEN OTHERS THEN
    v_forged := false;
    GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT;
  END;

  RESET role;
  IF v_forged THEN
    RAISE EXCEPTION 'TEST 1 FAILED: customer forged order to delivered/paid';
  END IF;
  RAISE NOTICE 'TEST 1 PASS: customer forge blocked (%)', v_msg;

  ---------------------------------------------------------------------------
  -- TEST 2: A customer CAN cancel their own pending order
  ---------------------------------------------------------------------------
  SET LOCAL role authenticated;
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text, true);

  UPDATE public.orders SET status = 'cancelled' WHERE id = v_order_a;

  RESET role;
  SELECT status INTO v_status FROM public.orders WHERE id = v_order_a;
  IF v_status <> 'cancelled' THEN
    RAISE EXCEPTION 'TEST 2 FAILED: cancel did not persist (status=%)', v_status;
  END IF;
  RAISE NOTICE 'TEST 2 PASS: legitimate cancellation succeeded';

  ---------------------------------------------------------------------------
  -- TEST 3: A customer cannot touch another customer's order at all
  ---------------------------------------------------------------------------
  SET LOCAL role authenticated;
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text, true);

  UPDATE public.orders SET status = 'cancelled' WHERE id = v_order_b;
  -- RLS silently drops the row from the USING scope -> zero rows updated.

  RESET role;
  SELECT status INTO v_status FROM public.orders WHERE id = v_order_b;
  IF v_status <> 'pending' THEN
    RAISE EXCEPTION 'TEST 3 FAILED: cross-user update leaked (status=%)', v_status;
  END IF;
  RAISE NOTICE 'TEST 3 PASS: cross-user update blocked';

  ---------------------------------------------------------------------------
  -- TEST 4: Discount is recomputed from the coupons table, ignoring client
  ---------------------------------------------------------------------------
  INSERT INTO public.coupons (code, discount_type, discount_value, is_active)
  VALUES ('SECTEST10', 'percent', 10, true)
  ON CONFLICT (code) DO UPDATE
    SET discount_type = EXCLUDED.discount_type,
        discount_value = EXCLUDED.discount_value,
        is_active = true
  RETURNING id INTO v_coupon_id;

  -- Customer tries to insert an order with an inflated client-supplied discount
  SET LOCAL role authenticated;
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text, true);

  INSERT INTO public.orders (
    user_id, order_number, status, address_snapshot, delivery_type,
    subtotal, discount, delivery_fee, total, payment_status, payment_method,
    coupon_code
  ) VALUES (
    v_user_a, 'TEST-DISC-' || floor(random()*1e6)::text, 'pending',
    '{}'::jsonb, 'instant', 0, 999999, 0, 0, 'pending', 'cod',
    'SECTEST10'
  );

  RESET role;

  -- The trigger zeroes subtotal/discount/total on INSERT; add a real item so
  -- recompute runs and validates the coupon.
  DECLARE
    v_new_order uuid;
    v_product uuid;
  BEGIN
    SELECT id INTO v_new_order FROM public.orders
     WHERE user_id = v_user_a AND coupon_code = 'SECTEST10'
     ORDER BY created_at DESC LIMIT 1;

    SELECT id INTO v_product FROM public.products WHERE is_active = true LIMIT 1;
    IF v_product IS NULL THEN
      RAISE NOTICE 'TEST 4 SKIP: no active products to attach';
    ELSE
      -- Insert directly (bypass RLS as superuser) to control price precisely.
      INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, line_total)
      VALUES (v_new_order, v_product, 1, 1000, 1000);

      SELECT discount INTO v_discount FROM public.orders WHERE id = v_new_order;
      IF v_discount <> 100 THEN
        RAISE EXCEPTION 'TEST 4 FAILED: expected 10%% of 1000 = 100, got %', v_discount;
      END IF;
      RAISE NOTICE 'TEST 4 PASS: coupon discount recomputed to %', v_discount;
    END IF;
  END;

  ---------------------------------------------------------------------------
  -- TEST 5: Storage owner policy uses exact path match, not LIKE substring
  ---------------------------------------------------------------------------
  -- We can't invoke the storage RLS here without a storage.objects row, so
  -- assert the policy body was replaced (no LIKE '%<name>%' pattern anymore).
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