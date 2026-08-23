DROP POLICY IF EXISTS "Public read cms-media published folders" ON storage.objects;

CREATE POLICY "Public read cms-media published folders"
ON storage.objects FOR SELECT TO public
USING (
  bucket_id = 'cms-media'
  AND (storage.foldername(name))[1] = ANY (ARRAY[
    'public','hero','banner','banners','blog','recipe','recipes',
    'product','products','category','categories','video','videos'
  ])
);