-- Idempotency for Razorpay order creation
CREATE TABLE public.payment_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  idempotency_key text NOT NULL,
  razorpay_order_id text NOT NULL,
  amount_paise bigint NOT NULL,
  currency text NOT NULL DEFAULT 'INR',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX payment_intents_key_idx ON public.payment_intents(idempotency_key);
CREATE INDEX payment_intents_order_idx ON public.payment_intents(order_id, created_at DESC);

GRANT SELECT ON public.payment_intents TO authenticated;
GRANT ALL ON public.payment_intents TO service_role;
ALTER TABLE public.payment_intents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners can view their payment intents"
ON public.payment_intents FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = payment_intents.order_id AND o.user_id = auth.uid()));
CREATE POLICY "Admins can view payment intents"
ON public.payment_intents FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Duplicate-capture guard: one settled capture per Razorpay payment id
CREATE TABLE public.payment_captures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  razorpay_payment_id text NOT NULL,
  razorpay_order_id text,
  amount_paise bigint NOT NULL,
  status text NOT NULL,
  source text NOT NULL DEFAULT 'checkout',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX payment_captures_payment_idx ON public.payment_captures(razorpay_payment_id);
CREATE INDEX payment_captures_order_idx ON public.payment_captures(order_id, created_at DESC);

GRANT SELECT ON public.payment_captures TO authenticated;
GRANT ALL ON public.payment_captures TO service_role;
ALTER TABLE public.payment_captures ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners can view their captures"
ON public.payment_captures FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = payment_captures.order_id AND o.user_id = auth.uid()));
CREATE POLICY "Admins can view captures"
ON public.payment_captures FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Webhook delivery log
CREATE TABLE public.webhook_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL DEFAULT 'razorpay',
  event_id text,
  event_type text,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  payment_id text,
  signature_valid boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'received',
  reason text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  attempts integer NOT NULL DEFAULT 1,
  duplicate_of uuid REFERENCES public.webhook_deliveries(id) ON DELETE SET NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX webhook_deliveries_event_idx ON public.webhook_deliveries(provider, event_id) WHERE event_id IS NOT NULL;
CREATE INDEX webhook_deliveries_recent_idx ON public.webhook_deliveries(received_at DESC);

GRANT SELECT ON public.webhook_deliveries TO authenticated;
GRANT ALL ON public.webhook_deliveries TO service_role;
ALTER TABLE public.webhook_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can view webhook deliveries"
ON public.webhook_deliveries FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_webhook_deliveries_updated_at
BEFORE UPDATE ON public.webhook_deliveries
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Reconciliation job runs
CREATE TABLE public.reconciliation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL DEFAULT 'cron',
  checked integer NOT NULL DEFAULT 0,
  changed integer NOT NULL DEFAULT 0,
  failed integer NOT NULL DEFAULT 0,
  duration_ms integer,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reconciliation_runs_recent_idx ON public.reconciliation_runs(created_at DESC);

GRANT SELECT ON public.reconciliation_runs TO authenticated;
GRANT ALL ON public.reconciliation_runs TO service_role;
ALTER TABLE public.reconciliation_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can view reconciliation runs"
ON public.reconciliation_runs FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));