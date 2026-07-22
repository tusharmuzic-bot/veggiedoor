
-- Consolidate storage read policies into one per bucket scope
DROP POLICY IF EXISTS "Public can read cms-media" ON storage.objects;
DROP POLICY IF EXISTS "Public can read product-images" ON storage.objects;
CREATE POLICY "Public can read veggiedoor buckets"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id IN ('cms-media', 'product-images'));

-- Tighten site_visits INSERT policy to strictly bind user_id to auth.uid()
DROP POLICY IF EXISTS "Anyone can log visits" ON public.site_visits;
CREATE POLICY "Anyone can log visits"
  ON public.site_visits FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    length(COALESCE(path, '')) BETWEEN 1 AND 2048
    AND (
      (auth.uid() IS NULL AND user_id IS NULL)
      OR (auth.uid() IS NOT NULL AND user_id = auth.uid())
    )
  );
