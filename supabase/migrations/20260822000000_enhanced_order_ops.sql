-- Create refund requests table for workflow
CREATE TABLE public.refund_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid REFERENCES public.orders(id) ON DELETE CASCADE NOT NULL,
    amount numeric(12,2) NOT NULL,
    reason text,
    internal_note text,
    status text NOT NULL DEFAULT 'pending', -- pending, approved, rejected
    requested_by uuid REFERENCES auth.users(id),
    processed_by uuid REFERENCES auth.users(id),
    processed_at timestamptz,
    created_at timestamptz DEFAULT now()
);

-- Enhance order_status_events with internal notes and actor
ALTER TABLE public.order_status_events 
ADD COLUMN IF NOT EXISTS internal_note text,
ADD COLUMN IF NOT EXISTS actor_id uuid REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS actor_email text;

-- Add template_type to notification_templates if missing
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='notification_templates' AND column_name='template_type') THEN
        ALTER TABLE public.notification_templates ADD COLUMN template_type text DEFAULT 'both';
    END IF;
END $$;

-- Security & Grants
GRANT SELECT, INSERT, UPDATE ON public.refund_requests TO authenticated;
GRANT ALL ON public.refund_requests TO service_role;

ALTER TABLE public.refund_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage refund requests" ON public.refund_requests
    FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Customers can view their own refund requests" ON public.refund_requests
    FOR SELECT TO authenticated USING (
        EXISTS (SELECT 1 FROM public.orders WHERE id = order_id AND user_id = auth.uid())
    );

-- Grant on order_status_events for updates
GRANT UPDATE ON public.order_status_events TO authenticated;
