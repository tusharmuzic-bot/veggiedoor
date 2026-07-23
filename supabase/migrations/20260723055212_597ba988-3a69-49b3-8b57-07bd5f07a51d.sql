DROP POLICY IF EXISTS "Anyone can log visits" ON public.site_visits;
CREATE POLICY "Anyone can log visits" ON public.site_visits
  FOR INSERT
  WITH CHECK (
    length(COALESCE(path,'')) BETWEEN 1 AND 2048
    AND user_id IS NOT DISTINCT FROM auth.uid()
  );