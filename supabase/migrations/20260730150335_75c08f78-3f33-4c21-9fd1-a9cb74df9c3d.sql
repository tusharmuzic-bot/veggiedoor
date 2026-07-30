
-- 1) Storage: stop the blanket public read from exposing avatars
DROP POLICY IF EXISTS "Public read cms-media" ON storage.objects;

CREATE POLICY "Public read cms-media non-avatar"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'cms-media'
  AND (storage.foldername(name))[1] IS DISTINCT FROM 'avatars'
);

CREATE POLICY "Owners and admins read cms-media avatars"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'cms-media'
  AND (storage.foldername(name))[1] = 'avatars'
  AND (
    (storage.foldername(name))[2] = auth.uid()::text
    OR public.has_role(auth.uid(), 'admin')
  )
);

-- 2) page_seo: allow public read of published SEO metadata
GRANT SELECT ON public.page_seo TO anon, authenticated;

CREATE POLICY "Public can read published page SEO"
ON public.page_seo FOR SELECT
TO anon, authenticated
USING (true);
