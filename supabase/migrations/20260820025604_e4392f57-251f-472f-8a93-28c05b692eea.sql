CREATE TABLE IF NOT EXISTS public.refund_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid REFERENCES public.orders(id) ON DELETE CASCADE NOT NULL,
    amount numeric(12,2) NOT NULL,
    reason text,
    internal_note text,
    status text NOT NULL DEFAULT 'pending',
    requested_by uuid,
    processed_by uuid,
    processed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.refund_requests TO authenticated;
GRANT ALL ON public.refund_requests TO service_role;

ALTER TABLE public.refund_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can manage refund requests" ON public.refund_requests;
CREATE POLICY "Admins can manage refund requests" ON public.refund_requests
    FOR ALL TO authenticated
    USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
    WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

DROP POLICY IF EXISTS "Customers can view their own refund requests" ON public.refund_requests;
CREATE POLICY "Customers can view their own refund requests" ON public.refund_requests
    FOR SELECT TO authenticated USING (
        EXISTS (SELECT 1 FROM public.orders o WHERE o.id = refund_requests.order_id AND o.user_id = auth.uid())
    );

ALTER TABLE public.order_status_events
    ADD COLUMN IF NOT EXISTS internal_note text,
    ADD COLUMN IF NOT EXISTS actor_id uuid,
    ADD COLUMN IF NOT EXISTS actor_email text;