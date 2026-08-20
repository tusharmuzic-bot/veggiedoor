-- Add cancellation and refund tracking to orders
ALTER TABLE public.orders 
ADD COLUMN IF NOT EXISTS cancellation_reason text,
ADD COLUMN IF NOT EXISTS refund_status text DEFAULT 'none',
ADD COLUMN IF NOT EXISTS refund_amount numeric(12,2) DEFAULT 0;

-- Grant access to these columns
GRANT SELECT, UPDATE ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
