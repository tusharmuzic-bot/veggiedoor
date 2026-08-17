-- Improve rider wallet and withdrawal security/flow

-- 1. Update the status check for rider_withdrawals to include 'approved'
DO $$ 
BEGIN
    ALTER TABLE public.rider_withdrawals DROP CONSTRAINT IF EXISTS rider_withdrawals_status_check;
    ALTER TABLE public.rider_withdrawals ADD CONSTRAINT rider_withdrawals_status_check CHECK (status IN ('pending', 'approved', 'completed', 'failed'));
END $$;

-- 2. Explicitly define RLS policies for rider_wallets
DROP POLICY IF EXISTS "Riders can view their own wallet" ON public.rider_wallets;
CREATE POLICY "Riders can view their own wallet"
ON public.rider_wallets
FOR SELECT
TO authenticated
USING (auth.uid() = rider_id);

DROP POLICY IF EXISTS "Admins can view all wallets" ON public.rider_wallets;
CREATE POLICY "Admins can view all wallets"
ON public.rider_wallets
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

-- 3. Explicitly define RLS policies for rider_withdrawals
DROP POLICY IF EXISTS "Riders can view their own withdrawals" ON public.rider_withdrawals;
CREATE POLICY "Riders can view their own withdrawals"
ON public.rider_withdrawals
FOR SELECT
TO authenticated
USING (auth.uid() = rider_id);

DROP POLICY IF EXISTS "Riders can request withdrawals" ON public.rider_withdrawals;
CREATE POLICY "Riders can request withdrawals"
ON public.rider_withdrawals
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = rider_id);

DROP POLICY IF EXISTS "Admins can view all withdrawals" ON public.rider_withdrawals;
CREATE POLICY "Admins can view all withdrawals"
ON public.rider_withdrawals
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

DROP POLICY IF EXISTS "Admins can update withdrawals" ON public.rider_withdrawals;
CREATE POLICY "Admins can update withdrawals"
ON public.rider_withdrawals
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

-- 4. Re-grant permissions to be safe
GRANT SELECT ON public.rider_wallets TO authenticated;
GRANT SELECT, INSERT ON public.rider_withdrawals TO authenticated;
GRANT ALL ON public.rider_wallets TO service_role;
GRANT ALL ON public.rider_withdrawals TO service_role;
