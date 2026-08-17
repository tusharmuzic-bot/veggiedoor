
-- 1. Create logs table
CREATE TABLE public.rider_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    rider_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    action text NOT NULL, -- 'login', 'logout', 'online', 'offline', 'status_change'
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamptz DEFAULT now()
);

GRANT SELECT ON public.rider_logs TO authenticated;
GRANT ALL ON public.rider_logs TO service_role;

ALTER TABLE public.rider_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Riders can see their own logs" 
ON public.rider_logs FOR SELECT 
TO authenticated 
USING (auth.uid() = rider_id);

CREATE POLICY "Admins can see all rider logs"
ON public.rider_logs FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 2. Add commission and payment tracking to orders
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS rider_commission numeric(10,2) DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS rider_payment_status text DEFAULT 'pending'; -- 'pending', 'confirmed', 'paid'

GRANT UPDATE(rider_commission, rider_payment_status) ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
