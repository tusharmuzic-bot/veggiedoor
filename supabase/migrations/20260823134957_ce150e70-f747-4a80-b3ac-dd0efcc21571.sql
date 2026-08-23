DROP POLICY IF EXISTS "Public read cms-media non-avatar" ON storage.objects;

CREATE POLICY "Public read cms-media published folders"
ON storage.objects FOR SELECT TO public
USING (
  bucket_id = 'cms-media'
  AND (storage.foldername(name))[1] = ANY (ARRAY[
    'public','hero','products','categories','blog','recipes','videos','banners'
  ])
);

CREATE POLICY "Admins read cms-media"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'cms-media' AND has_role(auth.uid(), 'admin'::app_role));