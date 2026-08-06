DROP POLICY IF EXISTS "Authenticated can insert metrics" ON public.security_metrics;
REVOKE INSERT, UPDATE, DELETE ON public.security_metrics FROM authenticated;
GRANT SELECT ON public.security_metrics TO authenticated;
GRANT ALL ON public.security_metrics TO service_role;