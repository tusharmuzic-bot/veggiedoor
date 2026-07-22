
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS pricing_mode text NOT NULL DEFAULT 'variants',
  ADD COLUMN IF NOT EXISTS price_per_kg numeric,
  ADD COLUMN IF NOT EXISTS price_per_gram numeric,
  ADD COLUMN IF NOT EXISTS price_per_unit_each numeric,
  ADD COLUMN IF NOT EXISTS min_qty_g integer DEFAULT 100,
  ADD COLUMN IF NOT EXISTS max_qty_g integer DEFAULT 5000,
  ADD COLUMN IF NOT EXISTS default_qty_g integer DEFAULT 500,
  ADD COLUMN IF NOT EXISTS step_g integer DEFAULT 50,
  ADD COLUMN IF NOT EXISTS weight_variants jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS allow_custom_qty boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS unit_label text;

-- Constrain pricing_mode
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_pricing_mode_check') THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_pricing_mode_check
      CHECK (pricing_mode IN ('variants','per_kg','per_gram','per_unit'));
  END IF;
END $$;

-- Backfill: infer price_per_kg from existing price_per_unit + base_weight_grams when missing
UPDATE public.products
SET price_per_kg = ROUND((price_per_unit::numeric / GREATEST(base_weight_grams,1)) * 1000, 2)
WHERE price_per_kg IS NULL AND base_weight_grams > 0;

-- Seed weight_variants for products lacking any: build from `weights` int[] if present, else common tiers
UPDATE public.products p
SET weight_variants = COALESCE(
  (
    SELECT jsonb_agg(jsonb_build_object(
      'grams', w,
      'price', ROUND((p.price_per_kg * w) / 1000.0, 2)
    ) ORDER BY w)
    FROM unnest(COALESCE(p.weights, ARRAY[250,500,1000])) AS w
  ),
  '[]'::jsonb
)
WHERE (weight_variants IS NULL OR weight_variants = '[]'::jsonb) AND price_per_kg IS NOT NULL;
