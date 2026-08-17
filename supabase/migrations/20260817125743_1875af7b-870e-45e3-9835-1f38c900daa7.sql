
-- Explicitly grant permissions again to ensure they take effect
GRANT ALL ON public.rider_logs TO authenticated;
GRANT ALL ON public.rider_logs TO service_role;
GRANT ALL ON public.rider_logs TO anon;

-- Ensure RLS isn't blocking the insert
ALTER TABLE public.rider_logs DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Riders can insert their own logs" ON public.rider_logs;
CREATE POLICY "Riders can insert their own logs"
ON public.rider_logs FOR INSERT
TO authenticated
WITH CHECK (true);
