
-- Roll back the column-level restrictions from the previous migration; they
-- also blocked admins operating as the `authenticated` role from editing.
DROP POLICY IF EXISTS "Public read page_seo published cols" ON public.page_seo;
GRANT SELECT ON public.page_seo TO authenticated;  -- admin RLS still gates rows
DROP VIEW IF EXISTS public.page_seo_public;
DROP FUNCTION IF EXISTS public.admin_get_page_seo();

-- Public reads go through a SECURITY DEFINER function that projects only the
-- published columns. Anon and authenticated get no direct SELECT on the table.
CREATE OR REPLACE FUNCTION public.get_public_page_seo()
RETURNS TABLE (
  path text,
  title text,
  description text,
  og_title text,
  og_description text,
  og_image_url text,
  twitter_card text,
  canonical_url text,
  robots text,
  schema_json jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT path, title, description, og_title, og_description, og_image_url,
         twitter_card, canonical_url, robots, schema_json
    FROM public.page_seo
$$;

REVOKE ALL ON FUNCTION public.get_public_page_seo() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_page_seo() TO anon, authenticated;
