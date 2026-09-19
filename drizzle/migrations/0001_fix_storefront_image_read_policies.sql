-- The storefront buckets are private buckets served through RLS, so reads must
-- not depend on bucket.public. Keep public read for storefront media, but scope
-- it to the two buckets, to client roles only, and never to reserved private
-- prefixes (KYC documents, delivery proofs, per-user uploads).
DROP POLICY IF EXISTS "Public read product-images" ON storage.objects;
CREATE POLICY "Public read product-images"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (
  bucket_id = 'product-images'
  AND (storage.foldername(name))[1] IS NOT NULL
  AND (storage.foldername(name))[1] NOT IN (
    'private', 'kyc', 'kyc-documents', 'proof', 'proofs', 'delivery-proof', 'users', 'avatars'
  )
);

DROP POLICY IF EXISTS "Public read cms-media published folders" ON storage.objects;
CREATE POLICY "Public read cms-media published folders"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (
  bucket_id = 'cms-media'
  AND (storage.foldername(name))[1] = ANY (ARRAY[
    'public','hero','banner','banners','blog','blog-og','recipe','recipes','recipes-og',
    'product','products','category','categories','video','videos','seo-og','brand-logos','misc'
  ])
);
