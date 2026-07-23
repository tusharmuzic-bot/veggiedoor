
-- 1) Authoritative line-item pricing on INSERT/UPDATE (skipped for admins)
CREATE OR REPLACE FUNCTION public.enforce_order_item_pricing()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  p RECORD;
  base numeric(10,2);
  bwg integer;
BEGIN
  -- Admins can set arbitrary prices (manual adjustments, refunds, etc.)
  IF auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::app_role) THEN
    IF NEW.line_total IS NULL OR NEW.line_total = 0 THEN
      NEW.line_total := COALESCE(NEW.unit_price,0) * COALESCE(NEW.quantity,1);
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.product_id IS NULL THEN
    RAISE EXCEPTION 'order_items.product_id is required';
  END IF;

  SELECT id, price_per_unit, discount_price, base_weight_grams, is_active
    INTO p FROM public.products WHERE id = NEW.product_id;
  IF NOT FOUND OR p.is_active = false THEN
    RAISE EXCEPTION 'product % is not available', NEW.product_id;
  END IF;

  base := COALESCE(p.discount_price, p.price_per_unit);
  bwg  := GREATEST(COALESCE(p.base_weight_grams, 1000), 1);

  IF NEW.weight_grams IS NOT NULL AND NEW.weight_grams > 0 THEN
    NEW.unit_price := ROUND(base * (NEW.weight_grams::numeric / bwg::numeric), 2);
  ELSE
    NEW.unit_price := base;
  END IF;

  IF NEW.quantity IS NULL OR NEW.quantity < 1 THEN NEW.quantity := 1; END IF;
  NEW.line_total := ROUND(NEW.unit_price * NEW.quantity, 2);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_order_item_pricing ON public.order_items;
CREATE TRIGGER trg_enforce_order_item_pricing
BEFORE INSERT OR UPDATE ON public.order_items
FOR EACH ROW EXECUTE FUNCTION public.enforce_order_item_pricing();

-- 2) On order INSERT, zero out client-supplied money fields (except discount, which we clamp later)
CREATE OR REPLACE FUNCTION public.enforce_order_totals_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;
  NEW.subtotal := 0;
  NEW.delivery_fee := 0;
  NEW.total := 0;
  IF NEW.discount IS NULL OR NEW.discount < 0 THEN NEW.discount := 0; END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_order_totals_insert ON public.orders;
CREATE TRIGGER trg_enforce_order_totals_insert
BEFORE INSERT ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.enforce_order_totals_on_insert();

-- 3) Recompute order totals whenever items change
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
  v_discount numeric(10,2);
  v_total numeric(10,2);
BEGIN
  SELECT COALESCE(SUM(line_total), 0) INTO v_subtotal
    FROM public.order_items WHERE order_id = _order_id;

  SELECT value INTO v_settings FROM public.site_settings WHERE key = 'general';
  IF v_settings IS NOT NULL THEN
    v_fee := COALESCE((v_settings->>'delivery_fee')::numeric, 0);
    v_free_min := COALESCE((v_settings->>'free_delivery_min')::numeric, 0);
  END IF;
  IF v_free_min > 0 AND v_subtotal >= v_free_min THEN v_fee := 0; END IF;

  SELECT LEAST(GREATEST(COALESCE(discount,0), 0), v_subtotal) INTO v_discount
    FROM public.orders WHERE id = _order_id;

  v_total := GREATEST(v_subtotal + v_fee - COALESCE(v_discount,0), 0);

  UPDATE public.orders
     SET subtotal = v_subtotal,
         delivery_fee = v_fee,
         discount = COALESCE(v_discount,0),
         total = v_total
   WHERE id = _order_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_recompute_order_totals()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.recompute_order_totals(OLD.order_id);
    RETURN OLD;
  ELSE
    PERFORM public.recompute_order_totals(NEW.order_id);
    RETURN NEW;
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_order_items_recompute ON public.order_items;
CREATE TRIGGER trg_order_items_recompute
AFTER INSERT OR UPDATE OR DELETE ON public.order_items
FOR EACH ROW EXECUTE FUNCTION public.trg_recompute_order_totals();
