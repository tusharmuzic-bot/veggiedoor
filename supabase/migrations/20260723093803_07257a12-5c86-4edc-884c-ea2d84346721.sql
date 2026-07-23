
-- 1. Draft columns for page_seo
ALTER TABLE public.page_seo
  ADD COLUMN IF NOT EXISTS has_draft boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS draft_title text,
  ADD COLUMN IF NOT EXISTS draft_description text,
  ADD COLUMN IF NOT EXISTS draft_og_title text,
  ADD COLUMN IF NOT EXISTS draft_og_description text,
  ADD COLUMN IF NOT EXISTS draft_og_image_url text,
  ADD COLUMN IF NOT EXISTS draft_twitter_card text,
  ADD COLUMN IF NOT EXISTS draft_canonical_url text,
  ADD COLUMN IF NOT EXISTS draft_robots text,
  ADD COLUMN IF NOT EXISTS draft_schema_json jsonb,
  ADD COLUMN IF NOT EXISTS draft_updated_at timestamptz,
  ADD COLUMN IF NOT EXISTS draft_updated_by uuid;

-- 2. Propagation metrics table
CREATE TABLE IF NOT EXISTS public.propagation_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity text NOT NULL,
  entity_id text,
  actor_id uuid,
  saved_at timestamptz NOT NULL DEFAULT now(),
  acked_at timestamptz,
  propagation_ms integer,
  breached boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.propagation_metrics TO authenticated;
GRANT ALL ON public.propagation_metrics TO service_role;

ALTER TABLE public.propagation_metrics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can insert propagation metrics" ON public.propagation_metrics;
CREATE POLICY "Authenticated can insert propagation metrics"
  ON public.propagation_metrics FOR INSERT TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated can update own metric ack" ON public.propagation_metrics;
CREATE POLICY "Authenticated can update own metric ack"
  ON public.propagation_metrics FOR UPDATE TO authenticated
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Admins can read propagation metrics" ON public.propagation_metrics;
CREATE POLICY "Admins can read propagation metrics"
  ON public.propagation_metrics FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX IF NOT EXISTS propagation_metrics_created_idx
  ON public.propagation_metrics (created_at DESC);

-- Realtime for propagation metrics + refreshed page_seo columns
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.propagation_metrics;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
