
CREATE TABLE public.pricing_mismatch_events (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('price_changed','coupon_rejected')),
  previous_total numeric(10,2) NOT NULL,
  server_total numeric(10,2) NOT NULL,
  delta numeric(10,2) GENERATED ALWAYS AS (server_total - previous_total) STORED,
  coupon_code text,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  user_agent text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX pricing_mismatch_events_created_at_idx ON public.pricing_mismatch_events (created_at DESC);

GRANT SELECT, INSERT ON public.pricing_mismatch_events TO authenticated;
GRANT ALL ON public.pricing_mismatch_events TO service_role;

ALTER TABLE public.pricing_mismatch_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "insert own pricing mismatch"
  ON public.pricing_mismatch_events
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL AND (user_id IS NULL OR user_id = auth.uid()));

CREATE POLICY "admins read pricing mismatch"
  ON public.pricing_mismatch_events
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));
