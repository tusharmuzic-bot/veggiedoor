
-- 1. Extend notification_preferences with contact + per-category channels + master channel toggles
ALTER TABLE public.notification_preferences
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS in_app_enabled BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS email_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sms_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS push_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS channel_categories JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 2. Extend notification_campaigns with throttling + channels
ALTER TABLE public.notification_campaigns
  ADD COLUMN IF NOT EXISTS channels JSONB NOT NULL DEFAULT '["in_app"]'::jsonb,
  ADD COLUMN IF NOT EXISTS max_recipients INTEGER,
  ADD COLUMN IF NOT EXISTS send_rate_per_min INTEGER,
  ADD COLUMN IF NOT EXISTS max_per_user_per_day INTEGER;

-- 3. Add channel + snooze awareness to deliveries
ALTER TABLE public.notification_deliveries
  ADD COLUMN IF NOT EXISTS channel TEXT NOT NULL DEFAULT 'in_app';

-- 4. Snoozes (per-user per-category or per-delivery)
CREATE TABLE IF NOT EXISTS public.notification_snoozes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category notif_category,           -- category-wide snooze
  delivery_id UUID REFERENCES public.notification_deliveries(id) ON DELETE CASCADE,
  until_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (category IS NOT NULL OR delivery_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_snoozes_user_active ON public.notification_snoozes(user_id, until_at);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_snoozes TO authenticated;
GRANT ALL ON public.notification_snoozes TO service_role;
ALTER TABLE public.notification_snoozes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own snoozes" ON public.notification_snoozes
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 5. Webhook endpoints (admin-managed)
CREATE TABLE IF NOT EXISTS public.notification_webhooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label TEXT NOT NULL,
  url TEXT NOT NULL,
  secret TEXT NOT NULL,
  events JSONB NOT NULL DEFAULT '["delivered","opened","clicked","dismissed"]'::jsonb,
  active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_webhooks TO authenticated;
GRANT ALL ON public.notification_webhooks TO service_role;
ALTER TABLE public.notification_webhooks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage webhooks" ON public.notification_webhooks
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_notif_webhooks_updated BEFORE UPDATE ON public.notification_webhooks
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 6. Webhook deliveries (queue + audit)
CREATE TABLE IF NOT EXISTS public.notification_webhook_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_id UUID NOT NULL REFERENCES public.notification_webhooks(id) ON DELETE CASCADE,
  event TEXT NOT NULL,               -- delivered | opened | clicked | dismissed
  payload JSONB NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  response_status INTEGER,
  response_body TEXT,
  delivered_at TIMESTAMPTZ,
  next_retry_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_wh_deliveries_pending ON public.notification_webhook_deliveries(next_retry_at) WHERE delivered_at IS NULL;
GRANT SELECT ON public.notification_webhook_deliveries TO authenticated;
GRANT ALL ON public.notification_webhook_deliveries TO service_role;
ALTER TABLE public.notification_webhook_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read webhook deliveries" ON public.notification_webhook_deliveries
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

-- 7. Web push subscriptions (per-device)
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_push_subs_user ON public.push_subscriptions(user_id);
GRANT SELECT, INSERT, DELETE ON public.push_subscriptions TO authenticated;
GRANT ALL ON public.push_subscriptions TO service_role;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own push subs" ON public.push_subscriptions
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 8. Trigger: enqueue webhook deliveries on delivery lifecycle events
CREATE OR REPLACE FUNCTION public.enqueue_notification_webhook_events()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  evt TEXT;
  wh RECORD;
  base JSONB;
BEGIN
  IF TG_OP = 'INSERT' THEN
    evt := 'delivered';
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.opened_at IS DISTINCT FROM OLD.opened_at AND NEW.opened_at IS NOT NULL THEN
      evt := 'opened';
    ELSIF NEW.clicked_at IS DISTINCT FROM OLD.clicked_at AND NEW.clicked_at IS NOT NULL THEN
      evt := 'clicked';
    ELSIF NEW.dismissed_at IS DISTINCT FROM OLD.dismissed_at AND NEW.dismissed_at IS NOT NULL THEN
      evt := 'dismissed';
    ELSE
      RETURN NEW;
    END IF;
  ELSE
    RETURN NEW;
  END IF;

  base := jsonb_build_object(
    'event', evt,
    'timestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'delivery_id', NEW.id,
    'campaign_id', NEW.campaign_id,
    'user_id', NEW.user_id,
    'category', NEW.category,
    'priority', NEW.priority,
    'title', NEW.title,
    'channel', NEW.channel
  );

  FOR wh IN
    SELECT id FROM public.notification_webhooks
    WHERE active = true AND (events ? evt)
  LOOP
    INSERT INTO public.notification_webhook_deliveries (webhook_id, event, payload, next_retry_at)
    VALUES (wh.id, evt, base, now());
  END LOOP;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_wh_deliveries_ins ON public.notification_deliveries;
CREATE TRIGGER trg_wh_deliveries_ins AFTER INSERT ON public.notification_deliveries
  FOR EACH ROW EXECUTE FUNCTION public.enqueue_notification_webhook_events();
DROP TRIGGER IF EXISTS trg_wh_deliveries_upd ON public.notification_deliveries;
CREATE TRIGGER trg_wh_deliveries_upd AFTER UPDATE ON public.notification_deliveries
  FOR EACH ROW EXECUTE FUNCTION public.enqueue_notification_webhook_events();
