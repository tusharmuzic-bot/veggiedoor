
DROP POLICY IF EXISTS "Anyone can log visits" ON public.site_visits;
CREATE POLICY "Anyone can log visits" ON public.site_visits
  FOR INSERT
  WITH CHECK (
    length(COALESCE(path, '')) BETWEEN 1 AND 2048
    AND (
      (auth.uid() IS NULL AND user_id IS NULL)
      OR (auth.uid() IS NOT NULL AND (user_id IS NULL OR user_id = auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Public read cms-media" ON storage.objects;
DROP POLICY IF EXISTS "Public read product-images" ON storage.objects;
