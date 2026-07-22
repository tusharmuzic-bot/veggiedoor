
-- 1. Backfill weight_variants from the legacy `weights` array when empty
UPDATE public.products
SET weight_variants = (
  SELECT jsonb_agg(
    jsonb_build_object(
      'grams', g,
      'price', ROUND((COALESCE(price_per_unit, 0)::numeric * g) / GREATEST(base_weight_grams, 1), 2)
    ) ORDER BY g
  )
  FROM unnest(COALESCE(weights, ARRAY[]::integer[])) AS g
)
WHERE (weight_variants IS NULL OR jsonb_array_length(weight_variants) = 0)
  AND weights IS NOT NULL
  AND array_length(weights, 1) > 0;

-- 2. Align default_qty_g to base weight when it was left at the generic default
UPDATE public.products
SET default_qty_g = base_weight_grams
WHERE base_weight_grams IS NOT NULL
  AND base_weight_grams > 0
  AND (default_qty_g IS NULL OR default_qty_g = 500);

-- 3. Fill price_per_kg when only legacy pricing exists
UPDATE public.products
SET price_per_kg = ROUND((price_per_unit::numeric * 1000) / GREATEST(base_weight_grams, 1), 2)
WHERE price_per_kg IS NULL
  AND price_per_unit IS NOT NULL
  AND base_weight_grams > 0;

-- 4. Sensible min/max/step derived from the product's actual weight
UPDATE public.products
SET
  min_qty_g = GREATEST(25, LEAST(min_qty_g, GREATEST(25, base_weight_grams / 4))),
  max_qty_g = GREATEST(max_qty_g, base_weight_grams * 4),
  step_g = CASE
    WHEN base_weight_grams < 100 THEN 5
    WHEN base_weight_grams < 500 THEN 25
    WHEN base_weight_grams < 2000 THEN 50
    ELSE 100
  END
WHERE base_weight_grams > 0;

-- 5. Default pricing_mode to 'variants' whenever variants exist, else per_kg
UPDATE public.products
SET pricing_mode = CASE
  WHEN weight_variants IS NOT NULL AND jsonb_array_length(weight_variants) > 0 THEN 'variants'
  WHEN price_per_kg IS NOT NULL THEN 'per_kg'
  ELSE COALESCE(pricing_mode, 'variants')
END
WHERE pricing_mode IS NULL OR pricing_mode = '';

-- 6. Ensure allow_custom_qty is true so shoppers get the slider
UPDATE public.products
SET allow_custom_qty = TRUE
WHERE allow_custom_qty IS NULL;

-- ============================================================================
-- Automatic audit trigger for product pricing/stock/weight changes
-- ============================================================================
CREATE OR REPLACE FUNCTION public.log_product_sensitive_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  changed jsonb := '{}'::jsonb;
  before_snap jsonb := '{}'::jsonb;
  after_snap jsonb := '{}'::jsonb;
BEGIN
  IF NEW.price_per_unit IS DISTINCT FROM OLD.price_per_unit THEN
    changed := changed || jsonb_build_object('price_per_unit', jsonb_build_object('before', OLD.price_per_unit, 'after', NEW.price_per_unit));
  END IF;
  IF NEW.price_per_kg IS DISTINCT FROM OLD.price_per_kg THEN
    changed := changed || jsonb_build_object('price_per_kg', jsonb_build_object('before', OLD.price_per_kg, 'after', NEW.price_per_kg));
  END IF;
  IF NEW.price_per_gram IS DISTINCT FROM OLD.price_per_gram THEN
    changed := changed || jsonb_build_object('price_per_gram', jsonb_build_object('before', OLD.price_per_gram, 'after', NEW.price_per_gram));
  END IF;
  IF NEW.price_per_unit_each IS DISTINCT FROM OLD.price_per_unit_each THEN
    changed := changed || jsonb_build_object('price_per_unit_each', jsonb_build_object('before', OLD.price_per_unit_each, 'after', NEW.price_per_unit_each));
  END IF;
  IF NEW.mrp IS DISTINCT FROM OLD.mrp THEN
    changed := changed || jsonb_build_object('mrp', jsonb_build_object('before', OLD.mrp, 'after', NEW.mrp));
  END IF;
  IF NEW.discount_price IS DISTINCT FROM OLD.discount_price THEN
    changed := changed || jsonb_build_object('discount_price', jsonb_build_object('before', OLD.discount_price, 'after', NEW.discount_price));
  END IF;
  IF NEW.stock IS DISTINCT FROM OLD.stock THEN
    changed := changed || jsonb_build_object('stock', jsonb_build_object('before', OLD.stock, 'after', NEW.stock));
  END IF;
  IF NEW.min_qty_g IS DISTINCT FROM OLD.min_qty_g THEN
    changed := changed || jsonb_build_object('min_qty_g', jsonb_build_object('before', OLD.min_qty_g, 'after', NEW.min_qty_g));
  END IF;
  IF NEW.max_qty_g IS DISTINCT FROM OLD.max_qty_g THEN
    changed := changed || jsonb_build_object('max_qty_g', jsonb_build_object('before', OLD.max_qty_g, 'after', NEW.max_qty_g));
  END IF;
  IF NEW.default_qty_g IS DISTINCT FROM OLD.default_qty_g THEN
    changed := changed || jsonb_build_object('default_qty_g', jsonb_build_object('before', OLD.default_qty_g, 'after', NEW.default_qty_g));
  END IF;
  IF NEW.step_g IS DISTINCT FROM OLD.step_g THEN
    changed := changed || jsonb_build_object('step_g', jsonb_build_object('before', OLD.step_g, 'after', NEW.step_g));
  END IF;
  IF NEW.weight_variants IS DISTINCT FROM OLD.weight_variants THEN
    changed := changed || jsonb_build_object('weight_variants', jsonb_build_object('before', OLD.weight_variants, 'after', NEW.weight_variants));
  END IF;
  IF NEW.pricing_mode IS DISTINCT FROM OLD.pricing_mode THEN
    changed := changed || jsonb_build_object('pricing_mode', jsonb_build_object('before', OLD.pricing_mode, 'after', NEW.pricing_mode));
  END IF;

  IF changed <> '{}'::jsonb THEN
    INSERT INTO public.admin_activity_log (actor_id, actor_email, action, entity, entity_id, metadata)
    VALUES (
      auth.uid(),
      (SELECT email FROM auth.users WHERE id = auth.uid()),
      'product.sensitive_change',
      'products',
      NEW.id,
      jsonb_build_object('name', NEW.name, 'slug', NEW.slug, 'changes', changed, 'source', 'db_trigger')
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_product_sensitive_changes ON public.products;
CREATE TRIGGER trg_log_product_sensitive_changes
AFTER UPDATE ON public.products
FOR EACH ROW
EXECUTE FUNCTION public.log_product_sensitive_changes();
