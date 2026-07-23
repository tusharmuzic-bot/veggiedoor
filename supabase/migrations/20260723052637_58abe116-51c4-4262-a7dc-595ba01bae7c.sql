-- Draft/publish workflow for preview mode
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS is_draft boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS published_at timestamptz;
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS is_draft boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS published_at timestamptz;
ALTER TABLE public.homepage_sections
  ADD COLUMN IF NOT EXISTS is_draft boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS published_at timestamptz;

-- Backfill: existing rows count as published now.
UPDATE public.products SET published_at = COALESCE(published_at, created_at) WHERE published_at IS NULL;
UPDATE public.categories SET published_at = COALESCE(published_at, created_at) WHERE published_at IS NULL;
UPDATE public.homepage_sections SET published_at = COALESCE(published_at, created_at) WHERE published_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_products_pub ON public.products (is_active, is_draft) WHERE is_active = true AND is_draft = false;
CREATE INDEX IF NOT EXISTS idx_categories_pub ON public.categories (is_active, is_draft) WHERE is_active = true AND is_draft = false;
CREATE INDEX IF NOT EXISTS idx_homepage_sections_pub ON public.homepage_sections (is_draft);

-- Make sure realtime publishes all CMS tables (idempotent adds).
DO $$
BEGIN
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.products; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.categories; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.homepage_sections; EXCEPTION WHEN duplicate_object THEN NULL; END;
END $$;
ALTER TABLE public.products REPLICA IDENTITY FULL;
ALTER TABLE public.categories REPLICA IDENTITY FULL;
ALTER TABLE public.homepage_sections REPLICA IDENTITY FULL;