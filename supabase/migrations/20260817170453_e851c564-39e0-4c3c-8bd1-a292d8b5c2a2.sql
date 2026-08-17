-- Create rider_wallets table
CREATE TABLE public.rider_wallets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rider_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
    balance DECIMAL(12, 2) DEFAULT 0.00 NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create rider_withdrawals table
CREATE TABLE public.rider_withdrawals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rider_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    amount DECIMAL(12, 2) NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Grant permissions
GRANT SELECT ON public.rider_wallets TO authenticated;
GRANT ALL ON public.rider_wallets TO service_role;

GRANT SELECT, INSERT ON public.rider_withdrawals TO authenticated;
GRANT ALL ON public.rider_withdrawals TO service_role;

-- Enable RLS
ALTER TABLE public.rider_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_withdrawals ENABLE ROW LEVEL SECURITY;

-- Policies for rider_wallets
CREATE POLICY "Riders can view their own wallet"
ON public.rider_wallets
FOR SELECT
TO authenticated
USING (auth.uid() = rider_id);

CREATE POLICY "Admins can view all wallets"
ON public.rider_wallets
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

-- Policies for rider_withdrawals
CREATE POLICY "Riders can view their own withdrawals"
ON public.rider_withdrawals
FOR SELECT
TO authenticated
USING (auth.uid() = rider_id);

CREATE POLICY "Riders can request withdrawals"
ON public.rider_withdrawals
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = rider_id);

CREATE POLICY "Admins can view all withdrawals"
ON public.rider_withdrawals
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "Admins can update withdrawals"
ON public.rider_withdrawals
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

-- Function to handle order delivery and update wallet
CREATE OR REPLACE FUNCTION public.handle_order_delivery_commission()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF (NEW.status = 'delivered' AND OLD.status != 'delivered' AND NEW.driver_id IS NOT NULL) THEN
        -- Upsert wallet
        INSERT INTO public.rider_wallets (rider_id, balance)
        VALUES (NEW.driver_id, COALESCE(NEW.rider_commission, 0))
        ON CONFLICT (rider_id) DO UPDATE
        SET balance = rider_wallets.balance + COALESCE(NEW.rider_commission, 0),
            updated_at = NOW();
            
        -- Log entry
        INSERT INTO public.rider_logs (rider_id, action, metadata)
        VALUES (NEW.driver_id, 'commission_earned', jsonb_build_object('order_id', NEW.id, 'amount', NEW.rider_commission));
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_order_delivered_commission
AFTER UPDATE ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.handle_order_delivery_commission();

-- Function to process withdrawal
CREATE OR REPLACE FUNCTION public.process_rider_withdrawal()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    current_balance DECIMAL(12, 2);
BEGIN
    IF (TG_OP = 'INSERT') THEN
        -- Check balance
        SELECT balance INTO current_balance FROM public.rider_wallets WHERE rider_id = NEW.rider_id;
        IF current_balance IS NULL OR current_balance < NEW.amount THEN
            RAISE EXCEPTION 'Insufficient balance';
        END IF;

        -- Deduct from wallet
        UPDATE public.rider_wallets 
        SET balance = balance - NEW.amount,
            updated_at = NOW()
        WHERE rider_id = NEW.rider_id;
        
        -- Log
        INSERT INTO public.rider_logs (rider_id, action, metadata)
        VALUES (NEW.rider_id, 'withdrawal_requested', jsonb_build_object('withdrawal_id', NEW.id, 'amount', NEW.amount));
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_withdrawal_request
BEFORE INSERT ON public.rider_withdrawals
FOR EACH ROW
EXECUTE FUNCTION public.process_rider_withdrawal();

-- Seed existing riders' wallets based on delivered orders
INSERT INTO public.rider_wallets (rider_id, balance)
SELECT driver_id, SUM(COALESCE(rider_commission, 0))
FROM public.orders
WHERE status = 'delivered' AND driver_id IS NOT NULL AND rider_payment_status = 'pending'
GROUP BY driver_id
ON CONFLICT (rider_id) DO UPDATE
SET balance = rider_wallets.balance + EXCLUDED.balance;
