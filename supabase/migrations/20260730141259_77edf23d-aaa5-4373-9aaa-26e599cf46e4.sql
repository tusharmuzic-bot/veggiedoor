CREATE TABLE public.payment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  event text NOT NULL,
  payment_status text,
  order_status text,
  transaction_id text,
  amount numeric(10,2),
  source text NOT NULL DEFAULT 'system',
  reason text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX payment_events_order_idx ON public.payment_events(order_id, created_at DESC);

GRANT SELECT ON public.payment_events TO authenticated;
GRANT ALL ON public.payment_events TO service_role;

ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can view their order payment events"
ON public.payment_events FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = payment_events.order_id AND o.user_id = auth.uid()));

CREATE POLICY "Admins can view all payment events"
ON public.payment_events FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TABLE public.payment_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  metric text NOT NULL,
  order_id uuid REFERENCES public.orders(id) ON DELETE CASCADE,
  count bigint NOT NULL DEFAULT 0,
  last_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX payment_metrics_unique_idx
  ON public.payment_metrics(metric, COALESCE(order_id, '00000000-0000-0000-0000-000000000000'::uuid));

GRANT SELECT ON public.payment_metrics TO authenticated;
GRANT ALL ON public.payment_metrics TO service_role;

ALTER TABLE public.payment_metrics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view payment metrics"
ON public.payment_metrics FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_payment_metrics_updated_at
BEFORE UPDATE ON public.payment_metrics
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.increment_payment_metric(_metric text, _order_id uuid DEFAULT NULL, _delta bigint DEFAULT 1)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.payment_metrics (metric, order_id, count, last_at)
  VALUES (_metric, _order_id, GREATEST(_delta, 0), now())
  ON CONFLICT (metric, COALESCE(order_id, '00000000-0000-0000-0000-000000000000'::uuid))
  DO UPDATE SET count = public.payment_metrics.count + GREATEST(_delta, 0), last_at = now();
END;
$$;

REVOKE ALL ON FUNCTION public.increment_payment_metric(text, uuid, bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_payment_metric(text, uuid, bigint) TO service_role;