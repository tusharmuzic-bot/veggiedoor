
-- 1) Idempotency: one delivery per (campaign, user, channel). Historical NULL-channel rows stay allowed.
CREATE UNIQUE INDEX IF NOT EXISTS notification_deliveries_unique_send
  ON public.notification_deliveries (campaign_id, user_id, channel)
  WHERE campaign_id IS NOT NULL AND channel IS NOT NULL;

-- Fast lookups for per-user daily cap and inbox listings
CREATE INDEX IF NOT EXISTS notification_deliveries_user_sent_idx
  ON public.notification_deliveries (user_id, sent_at DESC);

-- 2) Rewritten publisher: respects channels[], max_recipients, max_per_user_per_day, snoozes, category prefs.
CREATE OR REPLACE FUNCTION public.publish_campaign(_campaign_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c public.notification_campaigns%ROWTYPE;
  t JSONB;
  kind TEXT;
  channels TEXT[];
  n INTEGER := 0;
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN
    RAISE EXCEPTION 'not authorized';
  END IF;

  SELECT * INTO c FROM public.notification_campaigns WHERE id = _campaign_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'campaign not found'; END IF;

  t := COALESCE(c.targeting, '{"kind":"all"}'::jsonb);
  kind := COALESCE(t->>'kind','all');
  channels := COALESCE(
    ARRAY(SELECT jsonb_array_elements_text(c.channels)),
    ARRAY['in_app']::text[]
  );
  IF array_length(channels,1) IS NULL THEN channels := ARRAY['in_app']::text[]; END IF;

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
      -- Master enable must not be false
      AND NOT EXISTS (
        SELECT 1 FROM public.notification_preferences p
        WHERE p.user_id = u.id AND p.enabled = false
      )
      -- Category not disabled by user
      AND NOT EXISTS (
        SELECT 1 FROM public.notification_preferences p
        WHERE p.user_id = u.id
          AND (p.categories -> c.category::text) = 'false'::jsonb
      )
      -- No active snooze covering this category or "all"
      AND NOT EXISTS (
        SELECT 1 FROM public.notification_snoozes s
        WHERE s.user_id = u.id
          AND s.until_at > now()
          AND (s.category IS NULL OR s.category = c.category::text)
      )
      -- Per-user daily cap
      AND (
        c.max_per_user_per_day IS NULL
        OR (
          SELECT COUNT(*) FROM public.notification_deliveries d
          WHERE d.user_id = u.id
            AND d.sent_at > now() - INTERVAL '1 day'
        ) < c.max_per_user_per_day
      )
  ),
  capped AS (
    SELECT user_id FROM audience
    LIMIT COALESCE(c.max_recipients, 2147483647)
  ),
  expanded AS (
    SELECT a.user_id, ch AS channel
    FROM capped a
    CROSS JOIN unnest(channels) AS ch
  ),
  inserted AS (
    INSERT INTO public.notification_deliveries
      (campaign_id, user_id, channel, title, body, image_url, icon, category, priority, cta_label, cta_link)
    SELECT c.id, e.user_id, e.channel, c.title, c.body, c.image_url, c.icon,
           c.category, c.priority, c.cta_label, c.cta_link
    FROM expanded e
    ON CONFLICT (campaign_id, user_id, channel) WHERE campaign_id IS NOT NULL AND channel IS NOT NULL
    DO NOTHING
    RETURNING 1
  )
  SELECT COUNT(*) INTO n FROM inserted;

  UPDATE public.notification_campaigns
     SET status = 'sent', published_at = now()
   WHERE id = _campaign_id;

  RETURN n;
END $$;

-- 3) Mark-status helper for inbox interactions (bulk-safe, RLS-friendly).
CREATE OR REPLACE FUNCTION public.mark_delivery_status(_id uuid, _status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  IF _status NOT IN ('opened','clicked','dismissed') THEN
    RAISE EXCEPTION 'invalid status: %', _status;
  END IF;

  IF _status = 'opened' THEN
    UPDATE public.notification_deliveries
       SET opened_at = COALESCE(opened_at, now())
     WHERE id = _id AND user_id = auth.uid();
  ELSIF _status = 'clicked' THEN
    UPDATE public.notification_deliveries
       SET clicked_at = COALESCE(clicked_at, now()),
           opened_at  = COALESCE(opened_at, now())
     WHERE id = _id AND user_id = auth.uid();
  ELSIF _status = 'dismissed' THEN
    UPDATE public.notification_deliveries
       SET dismissed_at = COALESCE(dismissed_at, now())
     WHERE id = _id AND user_id = auth.uid();
  END IF;
END $$;

REVOKE ALL ON FUNCTION public.mark_delivery_status(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_delivery_status(uuid, text) TO authenticated;
