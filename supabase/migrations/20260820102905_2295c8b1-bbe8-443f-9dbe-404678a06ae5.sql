-- Ensure all authenticated users (including admins) can view orders they have access to
-- This migration reinforces existing policies and adds missing grants

-- 1. Reinforce grants for orders and related tables
GRANT SELECT ON public.orders TO authenticated;
GRANT SELECT ON public.order_items TO authenticated;
GRANT SELECT ON public.order_status_events TO authenticated;
GRANT SELECT ON public.products TO authenticated;

GRANT ALL ON public.orders TO service_role;
GRANT ALL ON public.order_items TO service_role;
GRANT ALL ON public.order_status_events TO service_role;
GRANT ALL ON public.products TO service_role;

-- 2. Audit and fix RLS policies for orders
-- Ensure admins can see all orders regardless of user_id
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'orders' AND policyname = 'Admins can view all orders'
    ) THEN
        CREATE POLICY "Admins can view all orders" ON public.orders
            FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
    END IF;

    -- Ensure admins can see all order items
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'order_items' AND policyname = 'Admins can view all order items'
    ) THEN
        CREATE POLICY "Admins can view all order items" ON public.order_items
            FOR SELECT TO authenticated USING (
                EXISTS (SELECT 1 FROM public.orders WHERE id = order_items.order_id)
            );
    END IF;

    -- Ensure admins can see all status events
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'order_status_events' AND policyname = 'Admins can view all status events'
    ) THEN
        CREATE POLICY "Admins can view all status events" ON public.order_status_events
            FOR SELECT TO authenticated USING (
                EXISTS (SELECT 1 FROM public.orders WHERE id = order_status_events.order_id)
            );
    END IF;
END $$;
