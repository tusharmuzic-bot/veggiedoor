
DROP POLICY IF EXISTS "Riders can view assigned orders" ON public.orders;
DROP POLICY IF EXISTS "Riders can update assigned order status" ON public.orders;

DROP POLICY IF EXISTS "Authenticated can view rider status" ON public.rider_availability;
CREATE POLICY "Rider status visible to owner admins and their customers"
ON public.rider_availability
FOR SELECT
TO authenticated
USING (
  user_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::app_role)
  OR EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.user_id = auth.uid()
      AND o.driver_id = rider_availability.user_id
      AND o.status IN ('confirmed','preparing','packed','out_for_delivery')
  )
);

DROP POLICY IF EXISTS "Riders can insert their own logs" ON public.rider_logs;
CREATE POLICY "Riders can insert their own logs"
ON public.rider_logs
FOR INSERT
TO authenticated
WITH CHECK (rider_id = auth.uid());
