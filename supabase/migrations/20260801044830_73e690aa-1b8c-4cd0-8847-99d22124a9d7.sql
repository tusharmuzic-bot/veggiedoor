-- 1) page_seo: remove the unrestricted public read; storefront reads go through
--    the security-definer function get_public_page_seo() which returns only
--    published columns (never draft_*).
DROP POLICY IF EXISTS "Public can read published page SEO" ON public.page_seo;
REVOKE SELECT ON public.page_seo FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.page_seo TO authenticated;
GRANT ALL ON public.page_seo TO service_role;
GRANT EXECUTE ON FUNCTION public.get_public_page_seo() TO anon, authenticated;

-- 2) site_visits: scope the admin read policy to authenticated requests only.
DROP POLICY IF EXISTS "Admins read visits" ON public.site_visits;
CREATE POLICY "Admins read visits" ON public.site_visits
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));