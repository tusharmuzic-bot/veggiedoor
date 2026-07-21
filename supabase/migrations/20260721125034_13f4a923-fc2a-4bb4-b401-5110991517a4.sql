
-- Media library extensions
ALTER TABLE public.media_files
  ADD COLUMN IF NOT EXISTS width integer,
  ADD COLUMN IF NOT EXISTS height integer,
  ADD COLUMN IF NOT EXISTS used_in jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DROP TRIGGER IF EXISTS media_files_updated_at ON public.media_files;
CREATE TRIGGER media_files_updated_at
  BEFORE UPDATE ON public.media_files
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Publish tracking on products
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS published_at timestamptz;

UPDATE public.products SET published_at = COALESCE(published_at, created_at) WHERE is_active = true AND published_at IS NULL;

-- Public read access to CMS media (so images render on the storefront)
DROP POLICY IF EXISTS "Public can read cms-media" ON storage.objects;
CREATE POLICY "Public can read cms-media"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'cms-media');

DROP POLICY IF EXISTS "Public can read product-images" ON storage.objects;
CREATE POLICY "Public can read product-images"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'product-images');

-- Authenticated users (admins gated at app layer) can manage CMS media
DROP POLICY IF EXISTS "Authenticated can manage cms-media" ON storage.objects;
CREATE POLICY "Authenticated can manage cms-media"
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (bucket_id IN ('cms-media','product-images'))
  WITH CHECK (bucket_id IN ('cms-media','product-images'));

-- Realtime: ensure all CMS tables are in the publication (idempotent)
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT unnest(ARRAY[
    'products','categories','homepage_sections','site_content','testimonials',
    'faqs','offers','nav_menus','nav_items','legal_pages','media_files',
    'page_seo','blog_posts','recipes','redirects','site_settings'
  ]) LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END LOOP;
END $$;
