
-- Redirects: only expose active rules publicly
DROP POLICY IF EXISTS "Public read redirects" ON public.redirects;
CREATE POLICY "Public read active redirects" ON public.redirects
  FOR SELECT USING (is_active = true);

-- Site content: add visibility flag and scope public/authenticated reads to it
ALTER TABLE public.site_content
  ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT true;

DROP POLICY IF EXISTS "Public read site content" ON public.site_content;
DROP POLICY IF EXISTS "Authenticated read site content" ON public.site_content;

CREATE POLICY "Public read public site content" ON public.site_content
  FOR SELECT TO anon USING (is_public = true);

CREATE POLICY "Authenticated read public site content" ON public.site_content
  FOR SELECT TO authenticated USING (is_public = true OR has_role(auth.uid(), 'admin'::app_role));
