
-- Resend delivery RPC: creates a new delivery for the same recipient
-- without duplicating the campaign send (campaign_id set NULL so the
-- unique idempotency index does not apply). Tracks the origin in metadata.
CREATE OR REPLACE FUNCTION public.resend_delivery(_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  src public.notification_deliveries%ROWTYPE;
  new_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  SELECT * INTO src FROM public.notification_deliveries WHERE id = _id AND user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'delivery not found'; END IF;

  INSERT INTO public.notification_deliveries
    (campaign_id, user_id, channel, title, body, image_url, icon, category, priority, cta_label, cta_link, metadata)
  VALUES
    (NULL, src.user_id, src.channel, src.title, src.body, src.image_url, src.icon, src.category, src.priority,
     src.cta_label, src.cta_link,
     COALESCE(src.metadata, '{}'::jsonb) || jsonb_build_object('resend_of', src.id, 'resent_at', now()))
  RETURNING id INTO new_id;

  RETURN new_id;
END $$;

REVOKE ALL ON FUNCTION public.resend_delivery(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resend_delivery(uuid) TO authenticated;

-- Enable realtime on webhook deliveries so the inbox timeline updates live.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='notification_webhook_deliveries'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.notification_webhook_deliveries';
  END IF;
END $$;

-- Index to make cursor pagination on (sent_at desc, id desc) per user fast.
CREATE INDEX IF NOT EXISTS notification_deliveries_user_sent_at_id_idx
  ON public.notification_deliveries (user_id, sent_at DESC, id DESC);

-- Index for timeline lookups by delivery_id inside webhook payload.
CREATE INDEX IF NOT EXISTS notification_webhook_deliveries_delivery_id_idx
  ON public.notification_webhook_deliveries ((payload->>'delivery_id'));
