DROP POLICY IF EXISTS "Anyone reads cache version" ON public.public_cache_version;
REVOKE SELECT ON public.public_cache_version FROM anon, authenticated;
GRANT SELECT ON public.public_cache_version TO service_role;
CREATE POLICY "Server role reads cache version"
  ON public.public_cache_version
  FOR SELECT
  TO service_role
  USING (true);