
-- ============ ENUMS ============
DO $$ BEGIN
  CREATE TYPE public.notif_category AS ENUM (
    'flash_sale','discount','coupon','new_product','limited_stock','back_in_stock',
    'delivery_update','order_update','recipe','blog','video','festival_offer',
    'seasonal','referral','membership','maintenance','emergency','announcement','custom'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.notif_priority AS ENUM ('low','normal','high','urgent');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.campaign_status AS ENUM ('draft','scheduled','sending','sent','paused','archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============ CAMPAIGNS ============
CREATE TABLE public.notification_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  subtitle TEXT,
  body TEXT,
  image_url TEXT,
  icon TEXT,
  emoji TEXT,
  category public.notif_category NOT NULL DEFAULT 'announcement',
  priority public.notif_priority NOT NULL DEFAULT 'normal',
  cta_label TEXT,
  cta_link TEXT,
  bg_color TEXT,
  fg_color TEXT,
  theme TEXT,
  animation TEXT,
  display_ms INTEGER NOT NULL DEFAULT 6000,
  sound_key TEXT,
  status public.campaign_status NOT NULL DEFAULT 'draft',
  targeting JSONB NOT NULL DEFAULT '{"kind":"all"}'::jsonb,
  schedule_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  repeat_rule TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_campaigns TO authenticated;
GRANT ALL ON public.notification_campaigns TO service_role;
ALTER TABLE public.notification_campaigns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage campaigns" ON public.notification_campaigns
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_campaigns_updated BEFORE UPDATE ON public.notification_campaigns
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX idx_campaigns_status ON public.notification_campaigns(status, schedule_at);

-- ============ DELIVERIES ============
CREATE TABLE public.notification_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID REFERENCES public.notification_campaigns(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT,
  image_url TEXT,
  icon TEXT,
  category public.notif_category NOT NULL DEFAULT 'announcement',
  priority public.notif_priority NOT NULL DEFAULT 'normal',
  cta_label TEXT,
  cta_link TEXT,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  delivered_at TIMESTAMPTZ,
  opened_at TIMESTAMPTZ,
  clicked_at TIMESTAMPTZ,
  dismissed_at TIMESTAMPTZ,
  saved BOOLEAN NOT NULL DEFAULT false,
  converted_order_id UUID,
  metadata JSONB
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_deliveries TO authenticated;
GRANT ALL ON public.notification_deliveries TO service_role;
ALTER TABLE public.notification_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own deliveries" ON public.notification_deliveries
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Users update own deliveries" ON public.notification_deliveries
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users delete own deliveries" ON public.notification_deliveries
  FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Admins insert deliveries" ON public.notification_deliveries
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE INDEX idx_deliveries_user ON public.notification_deliveries(user_id, sent_at DESC);
CREATE INDEX idx_deliveries_campaign ON public.notification_deliveries(campaign_id);

-- Realtime for the customer bell
ALTER PUBLICATION supabase_realtime ADD TABLE public.notification_deliveries;

-- ============ PREFERENCES ============
CREATE TABLE public.notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT true,
  sound_muted BOOLEAN NOT NULL DEFAULT false,
  categories JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_preferences TO authenticated;
GRANT ALL ON public.notification_preferences TO service_role;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own prefs" ON public.notification_preferences
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE TRIGGER trg_notif_prefs_updated BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ ANNOUNCEMENT BAR ============
CREATE TABLE public.announcement_bar (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message TEXT NOT NULL,
  cta_label TEXT,
  cta_link TEXT,
  bg_color TEXT,
  fg_color TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  countdown_at TIMESTAMPTZ,
  priority INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.announcement_bar TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.announcement_bar TO authenticated;
GRANT ALL ON public.announcement_bar TO service_role;
ALTER TABLE public.announcement_bar ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads active bars" ON public.announcement_bar
  FOR SELECT TO anon, authenticated
  USING (active AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at > now()));
CREATE POLICY "Admins manage bars" ON public.announcement_bar
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_announcement_updated BEFORE UPDATE ON public.announcement_bar
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ FLASH SALES ============
CREATE TABLE public.flash_sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  auto_notify BOOLEAN NOT NULL DEFAULT true,
  banner_image TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.flash_sales TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.flash_sales TO authenticated;
GRANT ALL ON public.flash_sales TO service_role;
ALTER TABLE public.flash_sales ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads active sales" ON public.flash_sales
  FOR SELECT TO anon, authenticated
  USING (active AND starts_at <= now() AND ends_at > now());
CREATE POLICY "Admins manage sales" ON public.flash_sales
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_flash_sales_updated BEFORE UPDATE ON public.flash_sales
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.flash_sale_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id UUID NOT NULL REFERENCES public.flash_sales(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sale_price NUMERIC(10,2) NOT NULL,
  UNIQUE (sale_id, product_id)
);
GRANT SELECT ON public.flash_sale_items TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.flash_sale_items TO authenticated;
GRANT ALL ON public.flash_sale_items TO service_role;
ALTER TABLE public.flash_sale_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads sale items" ON public.flash_sale_items
  FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.flash_sales s
    WHERE s.id = sale_id AND s.active AND s.starts_at <= now() AND s.ends_at > now()));
CREATE POLICY "Admins manage sale items" ON public.flash_sale_items
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE INDEX idx_flash_sale_items_product ON public.flash_sale_items(product_id);

-- ============ SOUND ASSETS ============
CREATE TABLE public.sound_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  url TEXT,
  volume NUMERIC(3,2) NOT NULL DEFAULT 0.7,
  enabled BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.sound_assets TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sound_assets TO authenticated;
GRANT ALL ON public.sound_assets TO service_role;
ALTER TABLE public.sound_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads sounds" ON public.sound_assets
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins manage sounds" ON public.sound_assets
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_sound_assets_updated BEFORE UPDATE ON public.sound_assets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.sound_assets (key, label) VALUES
  ('notification','Notification'),('success','Success'),('error','Error'),
  ('cart','Add to cart'),('checkout','Checkout'),('order','Order confirmed'),
  ('payment','Payment success'),('wishlist','Wishlist')
ON CONFLICT (key) DO NOTHING;

-- ============ CAMPAIGN FAN-OUT ============
-- Resolves targeting → user_ids and inserts one delivery row each.
CREATE OR REPLACE FUNCTION public.publish_campaign(_campaign_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c public.notification_campaigns%ROWTYPE;
  t JSONB;
  kind TEXT;
  n INTEGER := 0;
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN
    RAISE EXCEPTION 'not authorized';
  END IF;

  SELECT * INTO c FROM public.notification_campaigns WHERE id = _campaign_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'campaign not found'; END IF;

  t := COALESCE(c.targeting, '{"kind":"all"}'::jsonb);
  kind := COALESCE(t->>'kind','all');

  WITH audience AS (
    SELECT DISTINCT u.id AS user_id
    FROM auth.users u
    WHERE
      CASE
        WHEN kind = 'all' THEN true
        WHEN kind = 'users' THEN u.id::text = ANY (
          SELECT jsonb_array_elements_text(COALESCE(t->'user_ids','[]'::jsonb))
        )
        WHEN kind = 'vip' THEN EXISTS (
          SELECT 1 FROM public.orders o
          WHERE o.user_id = u.id
          GROUP BY o.user_id
          HAVING SUM(COALESCE(o.total,0)) >= COALESCE((t->>'min_spend')::numeric, 5000)
        )
        WHEN kind = 'new' THEN u.created_at > now() - INTERVAL '30 days'
        WHEN kind = 'returning' THEN (
          SELECT COUNT(*) FROM public.orders o WHERE o.user_id = u.id
        ) >= 2
        WHEN kind = 'inactive' THEN NOT EXISTS (
          SELECT 1 FROM public.orders o
          WHERE o.user_id = u.id
          AND o.created_at > now() - INTERVAL '60 days'
        )
        ELSE true
      END
      AND NOT EXISTS (
        SELECT 1 FROM public.notification_preferences p
        WHERE p.user_id = u.id AND p.enabled = false
      )
  ),
  inserted AS (
    INSERT INTO public.notification_deliveries
      (campaign_id, user_id, title, body, image_url, icon, category, priority, cta_label, cta_link)
    SELECT c.id, a.user_id, c.title, c.body, c.image_url, c.icon,
           c.category, c.priority, c.cta_label, c.cta_link
    FROM audience a
    RETURNING 1
  )
  SELECT COUNT(*) INTO n FROM inserted;

  UPDATE public.notification_campaigns
     SET status = 'sent', published_at = now()
   WHERE id = _campaign_id;

  RETURN n;
END $$;

REVOKE ALL ON FUNCTION public.publish_campaign(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.publish_campaign(UUID) TO authenticated;

-- ============ ORDER STATUS AUTO-NOTIFY ============
CREATE OR REPLACE FUNCTION public.notify_order_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_title TEXT;
  v_body TEXT;
BEGIN
  IF NEW.user_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;

  CASE NEW.status
    WHEN 'confirmed' THEN v_title := 'Order confirmed'; v_body := 'Your order has been confirmed.';
    WHEN 'preparing' THEN v_title := 'Preparing your order'; v_body := 'Your veggies are being packed fresh.';
    WHEN 'packed' THEN v_title := 'Order packed'; v_body := 'Your order is packed and ready to go.';
    WHEN 'out_for_delivery' THEN v_title := 'Out for delivery'; v_body := 'Your order is on the way!';
    WHEN 'delivered' THEN v_title := 'Delivered'; v_body := 'Your order has been delivered. Enjoy!';
    WHEN 'cancelled' THEN v_title := 'Order cancelled'; v_body := 'Your order was cancelled.';
    WHEN 'refunded' THEN v_title := 'Refund issued'; v_body := 'A refund has been processed.';
    ELSE RETURN NEW;
  END CASE;

  INSERT INTO public.notification_deliveries
    (user_id, title, body, category, priority, cta_label, cta_link)
  VALUES
    (NEW.user_id, v_title, v_body, 'order_update', 'high',
     'Track order', '/track/' || NEW.id::text);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_notify_order_status ON public.orders;
CREATE TRIGGER trg_notify_order_status
  AFTER INSERT OR UPDATE OF status ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.notify_order_status_change();
