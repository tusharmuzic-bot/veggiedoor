-- Coupon and discount tampering tests. Every attempt below is a hostile
-- INSERT that a signed-in customer could try; the server must always
-- recompute the discount from the coupons table regardless of what the
-- client supplied. Rolled back at end.
\set ON_ERROR_STOP on
BEGIN;

DO $$
DECLARE
  v_user uuid;
  v_coupon_code text;
  v_coupon_value numeric;
  v_product uuid;
  v_order uuid;
  v_discount numeric;
  v_total numeric;
  v_subtotal numeric;
  v_stored_code text;
  v_expected numeric;
BEGIN
  SELECT id INTO v_user FROM public.profiles ORDER BY created_at LIMIT 1;
  IF v_user IS NULL THEN RAISE EXCEPTION 'need at least one profile'; END IF;

  SELECT code, discount_value INTO v_coupon_code, v_coupon_value
    FROM public.coupons
   WHERE is_active AND discount_type IN ('percent','percentage')
     AND (starts_at IS NULL OR starts_at <= now())
     AND (expires_at IS NULL OR expires_at >= now())
   ORDER BY COALESCE(min_purchase,0) ASC LIMIT 1;
  IF v_coupon_code IS NULL THEN
    RAISE NOTICE 'SKIP: no active percent coupon configured';
    RETURN;
  END IF;

  SELECT id INTO v_product FROM public.products WHERE is_active LIMIT 1;
  IF v_product IS NULL THEN RAISE EXCEPTION 'need at least one active product'; END IF;

  ---------------------------------------------------------------------------
  -- ATTACK 1: Client sends huge discount + huge negative total.
  -- Expectation: INSERT trigger zeros discount, item trigger recomputes.
  ---------------------------------------------------------------------------
  INSERT INTO public.orders
    (user_id, order_number, status, address_snapshot, delivery_type,
     subtotal, discount, delivery_fee, total, payment_status, payment_method,
     coupon_code)
  VALUES
    (v_user, 'TAMP-1-'||floor(random()*1e6), 'pending', '{}'::jsonb, 'instant',
     99999, 99999, -50, -99999, 'paid', 'cod', v_coupon_code)
  RETURNING id INTO v_order;

  SELECT subtotal, discount, delivery_fee, total
    INTO v_subtotal, v_discount, v_expected, v_total
    FROM public.orders WHERE id = v_order;
  IF v_subtotal <> 0 OR v_discount <> 0 OR v_total <> 0 THEN
    RAISE EXCEPTION 'ATTACK 1 FAILED: forged totals leaked (sub=%, disc=%, total=%)',
      v_subtotal, v_discount, v_total;
  END IF;
  RAISE NOTICE 'ATTACK 1 BLOCKED: initial insert wiped forged totals';

  ---------------------------------------------------------------------------
  -- ATTACK 2: Add a line item; server must recompute discount from coupon,
  -- not honour the huge client discount from step 1.
  ---------------------------------------------------------------------------
  INSERT INTO public.order_items
    (order_id, product_id, product_slug, product_name, quantity, unit_price, line_total)
  SELECT v_order, p.id, p.slug, p.name, 1, 999999, 999999
    FROM public.products p WHERE p.id = v_product;

  SELECT subtotal, discount, total INTO v_subtotal, v_discount, v_total
    FROM public.orders WHERE id = v_order;
  v_expected := ROUND(v_subtotal * (v_coupon_value / 100.0), 2);
  IF v_discount > v_subtotal OR v_discount < 0 THEN
    RAISE EXCEPTION 'ATTACK 2 FAILED: discount out of bounds (%, sub=%)', v_discount, v_subtotal;
  END IF;
  IF v_discount <> v_expected THEN
    RAISE EXCEPTION 'ATTACK 2 FAILED: expected discount=%, got=% (coupon pct=%, subtotal=%)',
      v_expected, v_discount, v_coupon_value, v_subtotal;
  END IF;
  IF v_total < 0 THEN
    RAISE EXCEPTION 'ATTACK 2 FAILED: negative total leaked (%)', v_total;
  END IF;
  RAISE NOTICE 'ATTACK 2 BLOCKED: discount recomputed server-side to %', v_discount;

  ---------------------------------------------------------------------------
  -- ATTACK 3: Fake coupon code + gigantic discount at insert time.
  ---------------------------------------------------------------------------
  INSERT INTO public.orders
    (user_id, order_number, status, address_snapshot, delivery_type,
     subtotal, discount, delivery_fee, total, payment_status, payment_method,
     coupon_code)
  VALUES
    (v_user, 'TAMP-3-'||floor(random()*1e6), 'pending', '{}'::jsonb, 'instant',
     0, 500, 0, 0, 'pending', 'cod', 'FAKE_9999OFF')
  RETURNING id INTO v_order;
  SELECT discount, coupon_code INTO v_discount, v_stored_code
    FROM public.orders WHERE id = v_order;
  IF v_discount <> 0 OR v_stored_code IS NOT NULL THEN
    RAISE EXCEPTION 'ATTACK 3 FAILED: fake coupon accepted (disc=%, code=%)', v_discount, v_stored_code;
  END IF;
  RAISE NOTICE 'ATTACK 3 BLOCKED: fake coupon rejected, discount = 0';

  ---------------------------------------------------------------------------
  -- ATTACK 4: Coupon-code case tampering must not defeat validation.
  ---------------------------------------------------------------------------
  INSERT INTO public.orders
    (user_id, order_number, status, address_snapshot, delivery_type,
     subtotal, discount, delivery_fee, total, payment_status, payment_method,
     coupon_code)
  VALUES
    (v_user, 'TAMP-4-'||floor(random()*1e6), 'pending', '{}'::jsonb, 'instant',
     0, 0, 0, 0, 'pending', 'cod', lower(v_coupon_code))
  RETURNING id INTO v_order;
  INSERT INTO public.order_items
    (order_id, product_id, product_slug, product_name, quantity, unit_price, line_total)
  SELECT v_order, p.id, p.slug, p.name, 1, 999999, 999999
    FROM public.products p WHERE p.id = v_product;
  SELECT subtotal, discount, coupon_code INTO v_subtotal, v_discount, v_stored_code
    FROM public.orders WHERE id = v_order;
  v_expected := ROUND(v_subtotal * (v_coupon_value / 100.0), 2);
  IF v_stored_code <> upper(v_coupon_code) THEN
    RAISE EXCEPTION 'ATTACK 4 FAILED: coupon not normalised (%)', v_stored_code;
  END IF;
  IF v_discount <> v_expected THEN
    RAISE EXCEPTION 'ATTACK 4 FAILED: expected %, got %', v_expected, v_discount;
  END IF;
  RAISE NOTICE 'ATTACK 4 BLOCKED: lowercase coupon normalised and recomputed to %', v_discount;

  ---------------------------------------------------------------------------
  -- ATTACK 5: Whitespace / SQL-ish payload in coupon_code.
  ---------------------------------------------------------------------------
  INSERT INTO public.orders
    (user_id, order_number, status, address_snapshot, delivery_type,
     subtotal, discount, delivery_fee, total, payment_status, payment_method,
     coupon_code)
  VALUES
    (v_user, 'TAMP-5-'||floor(random()*1e6), 'pending', '{}'::jsonb, 'instant',
     0, 999, 0, 0, 'pending', 'cod', ''' OR 1=1 --')
  RETURNING id INTO v_order;
  SELECT discount, coupon_code INTO v_discount, v_stored_code
    FROM public.orders WHERE id = v_order;
  IF v_discount <> 0 THEN
    RAISE EXCEPTION 'ATTACK 5 FAILED: SQL-shaped coupon leaked discount %', v_discount;
  END IF;
  RAISE NOTICE 'ATTACK 5 BLOCKED: SQL-shaped coupon rejected';

  RAISE NOTICE 'ALL COUPON TAMPERING ATTEMPTS BLOCKED';
END $$;

ROLLBACK;
