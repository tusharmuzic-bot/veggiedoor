DROP POLICY IF EXISTS "Riders see assigned orders" ON public.orders;

CREATE OR REPLACE FUNCTION public.get_rider_orders(_delivered boolean DEFAULT false)
RETURNS TABLE (
  id uuid,
  order_number text,
  status text,
  payment_status text,
  total numeric,
  created_at timestamptz,
  updated_at timestamptz,
  address_snapshot jsonb,
  driver_id uuid,
  rider_commission numeric,
  rider_payment_status text,
  otp_verified_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT o.id, o.order_number, o.status, o.payment_status, o.total,
         o.created_at, o.updated_at, o.address_snapshot,
         o.driver_id, o.rider_commission, o.rider_payment_status, o.otp_verified_at
  FROM public.orders o
  WHERE o.driver_id = auth.uid()
    AND CASE WHEN _delivered
             THEN o.status = 'delivered'
             ELSE o.status = ANY (ARRAY['confirmed','preparing','packed','out_for_delivery'])
        END
  ORDER BY o.created_at DESC
$$;

REVOKE ALL ON FUNCTION public.get_rider_orders(boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_rider_orders(boolean) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_rider_orders(boolean) TO authenticated, service_role;