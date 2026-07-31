CREATE TABLE public.payment_retry_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  razorpay_link_id text NOT NULL UNIQUE,
  short_url text,
  amount_paise integer NOT NULL,
  status text NOT NULL DEFAULT 'created',
  razorpay_payment_id text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX payment_retry_links_order_idx ON public.payment_retry_links(order_id, created_at DESC);

GRANT SELECT ON public.payment_retry_links TO authenticated;
GRANT ALL ON public.payment_retry_links TO service_role;

ALTER TABLE public.payment_retry_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view payment retry links"
ON public.payment_retry_links FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_payment_retry_links_updated_at
BEFORE UPDATE ON public.payment_retry_links
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();