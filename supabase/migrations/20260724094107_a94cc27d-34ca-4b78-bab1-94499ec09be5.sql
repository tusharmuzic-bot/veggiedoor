-- Restrict draft SEO columns to admins only (via existing admin ALL policy).
-- Anonymous already lacks access; revoke from authenticated so customers cannot read drafts.
REVOKE SELECT (
  has_draft, draft_title, draft_description, draft_og_title, draft_og_description,
  draft_og_image_url, draft_twitter_card, draft_canonical_url, draft_robots,
  draft_schema_json, draft_updated_at, draft_updated_by
) ON public.page_seo FROM authenticated;