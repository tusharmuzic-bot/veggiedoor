-- 1. newsletter_subscriptions: anonymous sign-ups must be plain pending rows
DROP POLICY IF EXISTS "Public can insert subscriptions" ON public.newsletter_subscriptions;
CREATE POLICY "Public can submit pending subscriptions"
ON public.newsletter_subscriptions
FOR INSERT
TO anon
WITH CHECK (
  email ~* '^[^@\s]+@[^@\s]+\.[a-z]{2,}$'
  AND length(email) <= 254
  AND status = 'pending'::newsletter_status
  AND verified_at IS NULL
  AND unsubscribed_at IS NULL
);

-- 2. rider_applications: open submissions stay open, but only as pending applications
DROP POLICY IF EXISTS "Anyone can submit an application" ON public.rider_applications;
CREATE POLICY "Anyone can submit a pending application"
ON public.rider_applications
FOR INSERT
TO anon, authenticated
WITH CHECK (
  status = 'pending'
  AND length(name) BETWEEN 2 AND 120
  AND email ~* '^[^@\s]+@[^@\s]+\.[a-z]{2,}$'
  AND length(email) <= 254
  AND length(phone) BETWEEN 6 AND 20
  AND (vehicle_type IS NULL OR length(vehicle_type) <= 60)
  AND (experience_years IS NULL OR length(experience_years) <= 40)
);

-- 3. pricing_settings: only the singleton storefront pricing row is readable
DROP POLICY IF EXISTS "pricing_settings_public_read" ON public.pricing_settings;
CREATE POLICY "pricing_settings_public_read"
ON public.pricing_settings
FOR SELECT
TO anon, authenticated
USING (id IS TRUE);

-- 4. product_reviews: only reviews of published, active products are public
DROP POLICY IF EXISTS "Anyone can read reviews" ON public.product_reviews;
CREATE POLICY "Anyone can read reviews of published products"
ON public.product_reviews
FOR SELECT
TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.products p
    WHERE p.id = product_reviews.product_id
      AND p.is_active = true
      AND COALESCE(p.is_draft, false) = false
  )
);

-- 5. sound_assets: only enabled sounds are public
DROP POLICY IF EXISTS "Public reads sounds" ON public.sound_assets;
CREATE POLICY "Public reads enabled sounds"
ON public.sound_assets
FOR SELECT
TO anon, authenticated
USING (enabled = true AND url IS NOT NULL);

-- 6. nav_menus: only complete, named menu entries are public
DROP POLICY IF EXISTS "Public read nav menus" ON public.nav_menus;
DROP POLICY IF EXISTS "Authenticated read nav menus" ON public.nav_menus;
CREATE POLICY "Read published nav menus"
ON public.nav_menus
FOR SELECT
TO anon, authenticated
USING (key IS NOT NULL AND btrim(key) <> '' AND label IS NOT NULL AND btrim(label) <> '');

-- 7. shop_operating_hours: only the storefront-facing schedule keys are public
DROP POLICY IF EXISTS "Public read hours" ON public.shop_operating_hours;
CREATE POLICY "Public read storefront hours"
ON public.shop_operating_hours
FOR SELECT
TO anon, authenticated
USING (key IN ('general', 'default'));

-- 8. storage: keep storefront images readable but scope reads to public buckets
--    and known publishable folders instead of the whole bucket for every role.
DROP POLICY IF EXISTS "Public read product-images" ON storage.objects;
CREATE POLICY "Public read product-images"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (
  bucket_id = 'product-images'
  AND EXISTS (SELECT 1 FROM storage.buckets b WHERE b.id = 'product-images' AND b.public = true)
  AND (storage.foldername(name))[1] = ANY (ARRAY[
    'products','product','categories','category','gallery','hero','banner','banners',
    'blog','recipes','recipe','videos','video','misc'
  ])
);

DROP POLICY IF EXISTS "Public read cms-media published folders" ON storage.objects;
CREATE POLICY "Public read cms-media published folders"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (
  bucket_id = 'cms-media'
  AND EXISTS (SELECT 1 FROM storage.buckets b WHERE b.id = 'cms-media' AND b.public = true)
  AND (storage.foldername(name))[1] = ANY (ARRAY[
    'public','hero','banner','banners','blog','recipe','recipes',
    'product','products','category','categories','video','videos'
  ])
);
