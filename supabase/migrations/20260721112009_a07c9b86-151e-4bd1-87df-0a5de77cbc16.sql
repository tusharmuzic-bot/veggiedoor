
-- 1. Scope page_seo admin policy to authenticated
DROP POLICY IF EXISTS "Admins manage page_seo" ON public.page_seo;
CREATE POLICY "Admins manage page_seo" ON public.page_seo
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 2. Scope redirects policies
DROP POLICY IF EXISTS "Admins manage redirects" ON public.redirects;
CREATE POLICY "Admins manage redirects" ON public.redirects
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 3. Revoke public execute on trigger-only SECURITY DEFINER function
REVOKE EXECUTE ON FUNCTION public.grant_super_admin_owner() FROM PUBLIC, anon, authenticated;

-- 4. Tighten contact_messages anonymous insert with basic validation instead of always-true
DROP POLICY IF EXISTS "Anyone can submit" ON public.contact_messages;
CREATE POLICY "Anyone can submit contact message" ON public.contact_messages
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    length(coalesce(name, '')) BETWEEN 1 AND 200
    AND length(coalesce(email, '')) BETWEEN 3 AND 320
    AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    AND length(coalesce(message, '')) BETWEEN 1 AND 5000
  );

-- 5. Tighten site_visits anonymous insert
DROP POLICY IF EXISTS "Anyone can log visits" ON public.site_visits;
CREATE POLICY "Anyone can log visits" ON public.site_visits
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    length(coalesce(path, '')) BETWEEN 1 AND 2048
  );
