-- Verification and migration for rider payment tracking
DO $$
BEGIN
    -- Check for rider_commission column
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'rider_commission') THEN
        ALTER TABLE public.orders ADD COLUMN rider_commission NUMERIC DEFAULT 0;
    END IF;

    -- Check for rider_payment_status column
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'rider_payment_status') THEN
        ALTER TABLE public.orders ADD COLUMN rider_payment_status TEXT DEFAULT 'pending';
    END IF;
END $$;

-- Update RLS and Grants if needed
GRANT UPDATE (rider_payment_status, rider_commission) ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
