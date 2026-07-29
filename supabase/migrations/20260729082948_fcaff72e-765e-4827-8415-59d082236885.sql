CREATE TABLE IF NOT EXISTS public.error_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL CHECK (source IN ('client','server')),
  mechanism text,
  message text NOT NULL,
  stack text,
  route text,
  release text,
  user_agent text,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  fingerprint text NOT NULL,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','triaged','resolved','ignored')),
  resolved_at timestamptz,
  resolved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS error_events_created_at_idx ON public.error_events (created_at DESC);
CREATE INDEX IF NOT EXISTS error_events_fingerprint_idx ON public.error_events (fingerprint);
CREATE INDEX IF NOT EXISTS error_events_status_idx ON public.error_events (status);

GRANT ALL ON public.error_events TO service_role;
GRANT SELECT, UPDATE ON public.error_events TO authenticated;

ALTER TABLE public.error_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can read error events" ON public.error_events;
CREATE POLICY "Admins can read error events" ON public.error_events
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins can triage error events" ON public.error_events;
CREATE POLICY "Admins can triage error events" ON public.error_events
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));