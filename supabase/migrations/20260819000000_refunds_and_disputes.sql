-- Create table for order refund requests
CREATE TABLE public.order_refunds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE NOT NULL,
    user_id UUID NOT NULL, -- Customer who requested the refund
    reason TEXT NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', -- pending, approved, rejected, completed
    admin_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Create table for rider payment disputes
CREATE TABLE public.rider_disputes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rider_id UUID NOT NULL,
    withdrawal_id UUID REFERENCES public.rider_withdrawals(id) ON DELETE SET NULL,
    reason TEXT NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    status TEXT NOT NULL DEFAULT 'open', -- open, investigating, resolved, dismissed
    admin_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON public.order_refunds TO authenticated;
GRANT ALL ON public.order_refunds TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.rider_disputes TO authenticated;
GRANT ALL ON public.rider_disputes TO service_role;

-- RLS
ALTER TABLE public.order_refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_disputes ENABLE ROW LEVEL SECURITY;

-- Policies for order_refunds
CREATE POLICY "Users can view their own refund requests"
ON public.order_refunds FOR SELECT
TO authenticated
USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "Users can insert their own refund requests"
ON public.order_refunds FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can update refund requests"
ON public.order_refunds FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

-- Policies for rider_disputes
CREATE POLICY "Riders can view their own disputes"
ON public.rider_disputes FOR SELECT
TO authenticated
USING (auth.uid() = rider_id OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "Riders can insert their own disputes"
ON public.rider_disputes FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = rider_id);

CREATE POLICY "Admins can update disputes"
ON public.rider_disputes FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

-- Trigger for updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_refunds_updated_at BEFORE UPDATE ON public.order_refunds FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER set_disputes_updated_at BEFORE UPDATE ON public.rider_disputes FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
