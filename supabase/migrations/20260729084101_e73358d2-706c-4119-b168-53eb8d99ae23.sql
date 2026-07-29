ALTER TABLE public.error_events
  ADD COLUMN IF NOT EXISTS severity text NOT NULL DEFAULT 'error',
  ADD COLUMN IF NOT EXISTS replay_id uuid,
  ADD COLUMN IF NOT EXISTS alerted_at timestamptz;

CREATE INDEX IF NOT EXISTS error_events_fingerprint_idx ON public.error_events (fingerprint, created_at DESC);

CREATE TABLE IF NOT EXISTS public.web_vitals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  metric text NOT NULL,
  value numeric NOT NULL,
  rating text NOT NULL DEFAULT 'good',
  route text,
  release text,
  session_id text,
  user_id uuid,
  navigation_type text,
  user_agent text,
  context jsonb NOT NULL DEFAULT '{}'::jsonb
);

GRANT ALL ON public.web_vitals TO service_role;
GRANT SELECT ON public.web_vitals TO authenticated;
ALTER TABLE public.web_vitals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view web vitals"
  ON public.web_vitals FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE INDEX IF NOT EXISTS web_vitals_metric_created_idx ON public.web_vitals (metric, created_at DESC);
CREATE INDEX IF NOT EXISTS web_vitals_session_idx ON public.web_vitals (session_id);

CREATE TABLE IF NOT EXISTS public.session_replays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  session_id text NOT NULL,
  user_id uuid,
  route text,
  release text,
  user_agent text,
  fingerprint text,
  duration_ms integer,
  event_count integer NOT NULL DEFAULT 0,
  events jsonb NOT NULL DEFAULT '[]'::jsonb
);

GRANT ALL ON public.session_replays TO service_role;
GRANT SELECT ON public.session_replays TO authenticated;
ALTER TABLE public.session_replays ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view session replays"
  ON public.session_replays FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE INDEX IF NOT EXISTS session_replays_fingerprint_idx ON public.session_replays (fingerprint, created_at DESC);

INSERT INTO public.site_settings (key, value, is_public)
VALUES ('error_alerts', '{"enabled": false, "slack_webhook_url": "", "email_to": "", "min_severity": "critical", "vitals_alerts": false}'::jsonb, false)
ON CONFLICT (key) DO NOTHING;