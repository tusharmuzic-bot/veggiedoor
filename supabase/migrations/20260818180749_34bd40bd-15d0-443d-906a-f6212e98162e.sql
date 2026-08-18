DO $$ 
BEGIN 
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'rider_withdrawals' AND column_name = 'payout_data') THEN
    ALTER TABLE public.rider_withdrawals ADD COLUMN payout_data jsonb;
    ALTER TABLE public.rider_withdrawals ADD COLUMN payout_date timestamptz;
    ALTER TABLE public.rider_withdrawals ADD COLUMN external_payout_id text;
  END IF;
END $$;