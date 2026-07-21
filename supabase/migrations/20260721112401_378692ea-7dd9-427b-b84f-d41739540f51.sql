
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT false;

DROP POLICY IF EXISTS "Anyone reads settings" ON public.site_settings;

CREATE POLICY "Public reads public settings" ON public.site_settings
  FOR SELECT TO anon, authenticated
  USING (is_public = true);

CREATE POLICY "Admins read all settings" ON public.site_settings
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
