
-- 1) Extend orders
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS invoice_number text UNIQUE,
  ADD COLUMN IF NOT EXISTS platform_fee numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS taxes numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS coupon_code text,
  ADD COLUMN IF NOT EXISTS transaction_id text,
  ADD COLUMN IF NOT EXISTS special_instructions text,
  ADD COLUMN IF NOT EXISTS admin_notes text,
  ADD COLUMN IF NOT EXISTS estimated_delivery_at timestamptz,
  ADD COLUMN IF NOT EXISTS delivered_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz,
  ADD COLUMN IF NOT EXISTS driver_name text,
  ADD COLUMN IF NOT EXISTS driver_phone text,
  ADD COLUMN IF NOT EXISTS driver_vehicle text;

-- Widen status check
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_status_check
  CHECK (status = ANY (ARRAY[
    'pending','confirmed','preparing','packed',
    'out_for_delivery','delivered','cancelled','refunded'
  ]));

-- Invoice number generator
CREATE OR REPLACE FUNCTION public.generate_invoice_number()
RETURNS text
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  prefix text := 'INV-' || to_char(now(), 'YYYYMM') || '-';
  seq int;
BEGIN
  SELECT COALESCE(MAX((regexp_replace(invoice_number, '^' || prefix, ''))::int), 0) + 1
    INTO seq
    FROM public.orders
   WHERE invoice_number LIKE prefix || '%';
  RETURN prefix || lpad(seq::text, 4, '0');
END $$;

CREATE OR REPLACE FUNCTION public.set_invoice_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.invoice_number IS NULL THEN
    NEW.invoice_number := public.generate_invoice_number();
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_orders_set_invoice_number ON public.orders;
CREATE TRIGGER trg_orders_set_invoice_number
BEFORE INSERT ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.set_invoice_number();

-- Backfill invoice numbers for any existing orders
UPDATE public.orders SET invoice_number = public.generate_invoice_number()
 WHERE invoice_number IS NULL;

-- 2) order_status_events
CREATE TABLE IF NOT EXISTS public.order_status_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  status text NOT NULL,
  note text,
  actor_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.order_status_events TO authenticated;
GRANT ALL ON public.order_status_events TO service_role;

ALTER TABLE public.order_status_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own order events" ON public.order_status_events;
CREATE POLICY "Users view own order events" ON public.order_status_events
FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_status_events.order_id
          AND (o.user_id = auth.uid() OR public.has_role(auth.uid(),'admin')))
);

DROP POLICY IF EXISTS "Admins insert order events" ON public.order_status_events;
CREATE POLICY "Admins insert order events" ON public.order_status_events
FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE INDEX IF NOT EXISTS order_status_events_order_idx
  ON public.order_status_events(order_id, created_at DESC);

-- Trigger: record status change automatically
CREATE OR REPLACE FUNCTION public.record_order_status_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.order_status_events(order_id, status, actor_id, note)
    VALUES (NEW.id, NEW.status, auth.uid(), 'Order created');
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.order_status_events(order_id, status, actor_id)
    VALUES (NEW.id, NEW.status, auth.uid());
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_orders_record_status_event ON public.orders;
CREATE TRIGGER trg_orders_record_status_event
AFTER INSERT OR UPDATE OF status ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.record_order_status_event();

-- 3) admin_notifications
CREATE TABLE IF NOT EXISTS public.admin_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  title text NOT NULL,
  body text,
  entity text,
  entity_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, UPDATE, DELETE ON public.admin_notifications TO authenticated;
GRANT ALL ON public.admin_notifications TO service_role;

ALTER TABLE public.admin_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins view admin notifications" ON public.admin_notifications;
CREATE POLICY "Admins view admin notifications" ON public.admin_notifications
FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

DROP POLICY IF EXISTS "Admins update admin notifications" ON public.admin_notifications;
CREATE POLICY "Admins update admin notifications" ON public.admin_notifications
FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(),'admin'))
WITH CHECK (public.has_role(auth.uid(),'admin'));

DROP POLICY IF EXISTS "Admins delete admin notifications" ON public.admin_notifications;
CREATE POLICY "Admins delete admin notifications" ON public.admin_notifications
FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE INDEX IF NOT EXISTS admin_notifications_created_idx
  ON public.admin_notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS admin_notifications_unread_idx
  ON public.admin_notifications(read_at) WHERE read_at IS NULL;

-- Trigger: new order → admin notification
CREATE OR REPLACE FUNCTION public.notify_admins_on_new_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer text;
BEGIN
  SELECT COALESCE(display_name, 'Customer') INTO v_customer
    FROM public.profiles WHERE id = NEW.user_id;
  INSERT INTO public.admin_notifications(kind, title, body, entity, entity_id, metadata)
  VALUES (
    'new_order',
    'New order ' || NEW.order_number,
    COALESCE(v_customer,'Customer') || ' placed an order for ₹' || NEW.total::text,
    'orders', NEW.id,
    jsonb_build_object(
      'order_number', NEW.order_number,
      'invoice_number', NEW.invoice_number,
      'total', NEW.total,
      'payment_status', NEW.payment_status,
      'customer', v_customer
    )
  );
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_orders_notify_admins ON public.orders;
CREATE TRIGGER trg_orders_notify_admins
AFTER INSERT ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.notify_admins_on_new_order();

-- 4) Realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE public.order_status_events;
ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_notifications;
ALTER TABLE public.order_status_events REPLICA IDENTITY FULL;
ALTER TABLE public.admin_notifications REPLICA IDENTITY FULL;

-- 5) Ensure admin sound setting has a default row
INSERT INTO public.site_settings(key, value)
VALUES ('admin_notifications', jsonb_build_object('sound_enabled', true, 'volume', 0.5))
ON CONFLICT (key) DO NOTHING;
