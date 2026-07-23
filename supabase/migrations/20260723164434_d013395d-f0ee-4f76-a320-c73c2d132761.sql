
-- Remove overly permissive public read; keep admin management policy.
DROP POLICY IF EXISTS "Public read page_seo" ON public.page_seo;

-- Create a published-only view for public/storefront consumption.
CREATE OR REPLACE VIEW public.page_seo_public
WITH (security_invoker = false) AS
SELECT
  id, path, title, description,
  og_title, og_description, og_image_url,
  twitter_card, canonical_url, robots, schema_json,
  created_at, updated_at
FROM public.page_seo;

REVOKE ALL ON public.page_seo_public FROM PUBLIC;
GRANT SELECT ON public.page_seo_public TO anon, authenticated;
