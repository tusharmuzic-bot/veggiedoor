
DROP POLICY IF EXISTS "Authenticated read all faqs" ON public.faqs;
CREATE POLICY "Admins read all faqs" ON public.faqs FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

DROP POLICY IF EXISTS "Authenticated read all sections" ON public.homepage_sections;
CREATE POLICY "Admins read all sections" ON public.homepage_sections FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

DROP POLICY IF EXISTS "Authenticated read all legal pages" ON public.legal_pages;
CREATE POLICY "Admins read all legal pages" ON public.legal_pages FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

DROP POLICY IF EXISTS "Authenticated read all nav items" ON public.nav_items;
CREATE POLICY "Admins read all nav items" ON public.nav_items FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

DROP POLICY IF EXISTS "Authenticated read all offers" ON public.offers;
CREATE POLICY "Admins read all offers" ON public.offers FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

DROP POLICY IF EXISTS "Authenticated read all testimonials" ON public.testimonials;
CREATE POLICY "Admins read all testimonials" ON public.testimonials FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
