CREATE OR REPLACE FUNCTION public.enforce_order_item_pricing()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  p RECORD;
  g integer;
  variant_price numeric;
  variant_grams numeric;
BEGIN
  IF NEW.product_id IS NULL THEN
    RAISE EXCEPTION 'order_items.product_id is required';
  END IF;

  SELECT id, pricing_mode, price_per_kg, price_per_gram,
         price_per_unit_each, weight_variants, price_per_unit,
         base_weight_grams, is_active
    INTO p
    FROM public.products
   WHERE id = NEW.product_id;

  IF NOT FOUND OR p.is_active = false THEN
    RAISE EXCEPTION 'product % is not available', NEW.product_id;
  END IF;

  NEW.quantity := GREATEST(COALESCE(NEW.quantity, 1), 1);
  g := GREATEST(COALESCE(NEW.weight_grams, p.base_weight_grams, 1), 1);
  NEW.weight_grams := g;

  -- Preserve an explicit positive CMS price, but never let the admin role turn
  -- the storefront's zero placeholder into a zero-total payment order.
  IF auth.uid() IS NOT NULL
     AND public.has_role(auth.uid(), 'admin'::app_role)
     AND NEW.unit_price IS NOT NULL
     AND NEW.unit_price > 0 THEN
    NEW.line_total := ROUND(NEW.unit_price * NEW.quantity, 2);
    RETURN NEW;
  END IF;

  CASE COALESCE(p.pricing_mode, 'variants')
    WHEN 'per_kg' THEN
      IF p.price_per_kg IS NOT NULL THEN
        NEW.unit_price := ROUND(p.price_per_kg * g::numeric / 1000);
      END IF;
    WHEN 'per_gram' THEN
      IF p.price_per_gram IS NOT NULL THEN
        NEW.unit_price := ROUND(p.price_per_gram * g::numeric);
      END IF;
    WHEN 'per_unit' THEN
      IF p.price_per_unit_each IS NOT NULL THEN
        NEW.unit_price := ROUND(p.price_per_unit_each);
      END IF;
    WHEN 'variants' THEN
      IF jsonb_typeof(COALESCE(p.weight_variants, '[]'::jsonb)) = 'array'
         AND jsonb_array_length(COALESCE(p.weight_variants, '[]'::jsonb)) > 0 THEN
        SELECT (v->>'price')::numeric, (v->>'grams')::numeric
          INTO variant_price, variant_grams
          FROM jsonb_array_elements(p.weight_variants) v
         WHERE (v->>'grams')::numeric = g
           AND (v->>'price')::numeric > 0
         LIMIT 1;

        IF variant_price IS NULL THEN
          SELECT (v->>'price')::numeric, (v->>'grams')::numeric
            INTO variant_price, variant_grams
            FROM jsonb_array_elements(p.weight_variants) v
           WHERE (v->>'grams')::numeric >= g
             AND (v->>'grams')::numeric > 0
             AND (v->>'price')::numeric > 0
           ORDER BY (v->>'grams')::numeric ASC
           LIMIT 1;
        END IF;

        IF variant_price IS NULL THEN
          SELECT (v->>'price')::numeric, (v->>'grams')::numeric
            INTO variant_price, variant_grams
            FROM jsonb_array_elements(p.weight_variants) v
           WHERE (v->>'grams')::numeric > 0
             AND (v->>'price')::numeric > 0
           ORDER BY (v->>'grams')::numeric DESC
           LIMIT 1;
        END IF;

        IF variant_price IS NOT NULL AND variant_grams > 0 THEN
          NEW.unit_price := ROUND(variant_price / variant_grams * g);
        END IF;
      END IF;
    ELSE
      NULL;
  END CASE;

  IF NEW.unit_price IS NULL OR NEW.unit_price <= 0 THEN
    NEW.unit_price := ROUND(
      COALESCE(p.price_per_unit, 0) * g::numeric /
      GREATEST(COALESCE(p.base_weight_grams, 1000), 1)::numeric
    );
  END IF;

  IF NEW.unit_price IS NULL OR NEW.unit_price <= 0 THEN
    RAISE EXCEPTION 'product % has no valid price', NEW.product_id;
  END IF;

  NEW.line_total := ROUND(NEW.unit_price * NEW.quantity, 2);
  RETURN NEW;
END;
$$;