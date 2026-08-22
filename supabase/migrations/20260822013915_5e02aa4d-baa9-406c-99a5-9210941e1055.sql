DROP POLICY IF EXISTS "Rider status visible to owner admins and their customers" ON public.rider_availability;

CREATE POLICY "Rider row visible to self and admins"
ON public.rider_availability
FOR SELECT
TO authenticated
USING (user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role));

CREATE OR REPLACE FUNCTION public.get_order_rider_tracking(_order_id uuid)
RETURNS TABLE(
  rider_id uuid,
  name text,
  phone text,
  status text,
  is_online boolean,
  last_location jsonb,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ra.user_id, ra.name, ra.phone, ra.status, ra.is_online,
         ra.last_location, ra.updated_at
  FROM public.orders o
  JOIN public.rider_availability ra ON ra.user_id = o.driver_id
  WHERE o.id = _order_id
    AND (o.user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role))
    AND o.status = ANY (ARRAY['confirmed','preparing','packed','out_for_delivery','arriving']);
$$;

REVOKE ALL ON FUNCTION public.get_order_rider_tracking(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_order_rider_tracking(uuid) TO authenticated;