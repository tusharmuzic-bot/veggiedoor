-- 1. Create rider_bank_details table
CREATE TABLE public.rider_bank_details (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    rider_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    account_holder_name text NOT NULL,
    bank_name text NOT NULL,
    account_number_masked text NOT NULL,
    account_number_encrypted text NOT NULL,
    ifsc_code text NOT NULL,
    account_type text DEFAULT 'savings',
    verification_status text DEFAULT 'pending' CHECK (verification_status IN ('not_added', 'pending', 'verified', 'failed')),
    verification_error text,
    external_beneficiary_id text,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    UNIQUE(rider_id)
);

-- 2. Add total_withdrawn and pending_earnings to rider_wallets
ALTER TABLE public.rider_wallets 
ADD COLUMN total_withdrawn numeric(12,2) DEFAULT 0,
ADD COLUMN pending_earnings numeric(12,2) DEFAULT 0;

-- 3. Update rider_withdrawals with more statuses and reference info
ALTER TABLE public.rider_withdrawals
DROP CONSTRAINT IF EXISTS rider_withdrawals_status_check;

ALTER TABLE public.rider_withdrawals
ADD CONSTRAINT rider_withdrawals_status_check 
CHECK (status IN ('pending', 'approved', 'processing', 'paid', 'failed', 'rejected', 'cancelled'));

-- 4. Secure rider_bank_details with RLS
ALTER TABLE public.rider_bank_details ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON public.rider_bank_details TO authenticated;
GRANT ALL ON public.rider_bank_details TO service_role;

CREATE POLICY "Riders can manage own bank details"
ON public.rider_bank_details FOR ALL
TO authenticated
USING (auth.uid() = rider_id)
WITH CHECK (auth.uid() = rider_id);

CREATE POLICY "Admins can view all bank details"
ON public.rider_bank_details FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

-- 5. Helper function for masked account number
CREATE OR REPLACE FUNCTION public.mask_account_number(account_number text)
RETURNS text AS $$
BEGIN
    RETURN 'XXXX XXXX ' || right(account_number, 4);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. Trigger to auto-update total_withdrawn when withdrawal is completed
CREATE OR REPLACE FUNCTION public.handle_withdrawal_completion()
RETURNS TRIGGER AS $$
BEGIN
    IF (OLD.status IS DISTINCT FROM 'paid' AND NEW.status = 'paid') THEN
        UPDATE public.rider_wallets
        SET total_withdrawn = COALESCE(total_withdrawn, 0) + NEW.amount,
            updated_at = now()
        WHERE rider_id = NEW.rider_id;
    ELSIF (OLD.status = 'processing' AND NEW.status = 'failed') THEN
        -- If payout fails, return money to available balance
        UPDATE public.rider_wallets
        SET balance = balance + NEW.amount,
            updated_at = now()
        WHERE rider_id = NEW.rider_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_withdrawal_status_change
    AFTER UPDATE ON public.rider_withdrawals
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_withdrawal_completion();
