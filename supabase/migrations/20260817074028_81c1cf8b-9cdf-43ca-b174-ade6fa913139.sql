
-- 1. Add rider to app_role enum
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'rider';

-- 2. Update rider_availability table
ALTER TABLE public.rider_availability 
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

-- Update RLS for rider_availability
DROP POLICY IF EXISTS "Admins manage riders" ON public.rider_availability;
CREATE POLICY "Admins manage riders" ON public.rider_availability 
  FOR ALL TO authenticated 
  USING (public.has_role(auth.uid(), 'admin')) 
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Riders manage own availability" ON public.rider_availability;
CREATE POLICY "Riders manage own availability" ON public.rider_availability
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 3. Update orders table to include driver_id
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS driver_id uuid REFERENCES auth.users(id);

-- 4. Function for high-frequency location updates
CREATE OR REPLACE FUNCTION public.update_rider_location(_lat numeric, _lng numeric)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.rider_availability
  SET 
    last_location = jsonb_build_object('lat', _lat, 'lng', _lng),
    updated_at = now()
  WHERE user_id = auth.uid();
END;
$$;

REVOKE EXECUTE ON FUNCTION public.update_rider_location(numeric, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_rider_location(numeric, numeric) TO authenticated;

-- Grant permissions for riders to see orders
GRANT SELECT, UPDATE ON public.orders TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.order_status_events TO authenticated;

-- Policy for riders to see assigned orders
DROP POLICY IF EXISTS "Riders see assigned orders" ON public.orders;
CREATE POLICY "Riders see assigned orders" ON public.orders
  FOR SELECT TO authenticated
  USING (driver_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Riders update assigned orders" ON public.orders;
CREATE POLICY "Riders update assigned orders" ON public.orders
  FOR UPDATE TO authenticated
  USING (driver_id = auth.uid())
  WITH CHECK (driver_id = auth.uid());
