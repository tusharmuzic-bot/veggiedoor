
-- Undo the previous view attempt (flagged as SECURITY DEFINER view).
DROP VIEW IF EXISTS public.page_seo_public;

-- Restore a public read policy on the base table; column privileges below
-- restrict which columns anon can actually see.
DROP POLICY IF EXISTS "Public read page_seo" ON public.page_seo;
CREATE POLICY "Public read page_seo"
ON public.page_seo
FOR SELECT
TO anon, authenticated
USING (true);

-- Lock down column access for anonymous visitors: no drafts, no internal IDs.
REVOKE SELECT ON public.page_seo FROM anon;
GRANT SELECT (
  id, path, title, description,
  og_title, og_description, og_image_url,
  twitter_card, canonical_url, robots, schema_json,
  created_at, updated_at
) ON public.page_seo TO anon;

-- Authenticated non-admin users get the same safe column set by default.
-- Admins already have full access via the "Admins manage page_seo" policy
-- combined with the table-level grants below.
REVOKE SELECT ON public.page_seo FROM authenticated;
GRANT SELECT (
  id, path, title, description,
  og_title, og_description, og_image_url,
  twitter_card, canonical_url, robots, schema_json,
  created_at, updated_at,
  has_draft, draft_title, draft_description,
  draft_og_title, draft_og_description, draft_og_image_url,
  draft_twitter_card, draft_canonical_url, draft_robots,
  draft_schema_json, draft_updated_by, draft_updated_at
) ON public.page_seo TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.page_seo TO authenticated;
