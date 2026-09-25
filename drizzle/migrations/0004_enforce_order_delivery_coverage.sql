CREATE OR REPLACE FUNCTION public.enforce_order_delivery_coverage()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pin text;
  v_lat double precision;
  v_lng double precision;
  v_covered boolean := false;
BEGIN
  IF auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  v_pin := btrim(COALESCE(NEW.address_snapshot->>'pincode', ''));

  IF COALESCE(NEW.address_snapshot->>'latitude', '') ~ '^-?[0-9]+([.][0-9]+)?$' THEN
    v_lat := (NEW.address_snapshot->>'latitude')::double precision;
  END IF;
  IF COALESCE(NEW.address_snapshot->>'longitude', '') ~ '^-?[0-9]+([.][0-9]+)?$' THEN
    v_lng := (NEW.address_snapshot->>'longitude')::double precision;
  END IF;

  IF v_lat BETWEEN -90 AND 90 AND v_lng BETWEEN -180 AND 180 THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.delivery_zones z
      WHERE z.is_serviceable = true
        AND z.latitude IS NOT NULL
        AND z.longitude IS NOT NULL
        AND COALESCE(z.radius_km, 0) > 0
        AND 6371 * 2 * asin(
          sqrt(
            power(sin(radians(v_lat - z.latitude) / 2), 2) +
            cos(radians(v_lat)) * cos(radians(z.latitude)) *
            power(sin(radians(v_lng - z.longitude) / 2), 2)
          )
        ) <= z.radius_km
    ) INTO v_covered;
  END IF;

  IF NOT v_covered AND v_pin ~ '^[0-9]{6}$' THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.delivery_zones z
      WHERE z.is_serviceable = true AND z.pincode = v_pin
    ) INTO v_covered;
  END IF;

  IF NOT v_covered THEN
    RAISE EXCEPTION 'This address is outside our delivery area';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_order_delivery_coverage() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_enforce_order_delivery_coverage ON public.orders;
CREATE TRIGGER trg_enforce_order_delivery_coverage
BEFORE INSERT ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.enforce_order_delivery_coverage();