-- Secure rider_wallets
ALTER TABLE public.rider_wallets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Riders can view own wallet" ON public.rider_wallets;
CREATE POLICY "Riders can view own wallet" 
ON public.rider_wallets FOR SELECT 
TO authenticated 
USING (auth.uid() = rider_id);

DROP POLICY IF EXISTS "Admins can view all wallets" ON public.rider_wallets;
CREATE POLICY "Admins can view all wallets" 
ON public.rider_wallets FOR SELECT 
TO authenticated 
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

-- Secure rider_withdrawals
ALTER TABLE public.rider_withdrawals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Riders can manage own withdrawals" ON public.rider_withdrawals;
CREATE POLICY "Riders can manage own withdrawals" 
ON public.rider_withdrawals FOR ALL 
TO authenticated 
USING (auth.uid() = rider_id)
WITH CHECK (auth.uid() = rider_id);

DROP POLICY IF EXISTS "Admins can manage all withdrawals" ON public.rider_withdrawals;
CREATE POLICY "Admins can manage all withdrawals" 
ON public.rider_withdrawals FOR ALL 
TO authenticated 
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

-- Ensure grants (matching standard block for user-facing tables)
GRANT SELECT ON public.rider_wallets TO authenticated;
GRANT ALL ON public.rider_wallets TO service_role;

GRANT SELECT, INSERT, UPDATE ON public.rider_withdrawals TO authenticated;
GRANT ALL ON public.rider_withdrawals TO service_role;
