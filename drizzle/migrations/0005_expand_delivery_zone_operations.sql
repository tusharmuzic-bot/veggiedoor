ALTER TABLE public.delivery_zones
  ADD COLUMN IF NOT EXISTS priority integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS express_delivery_fee_override numeric(10,2),
  ADD COLUMN IF NOT EXISTS free_delivery_threshold_override numeric(10,2),
  ADD COLUMN IF NOT EXISTS minimum_order_value numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS surcharge numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS daily_order_capacity integer,
  ADD COLUMN IF NOT EXISTS auto_pause_when_full boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS operating_days integer[] NOT NULL DEFAULT ARRAY[0,1,2,3,4,5,6],
  ADD COLUMN IF NOT EXISTS opens_at time without time zone,
  ADD COLUMN IF NOT EXISTS closes_at time without time zone,
  ADD COLUMN IF NOT EXISTS paused_until timestamptz,
  ADD COLUMN IF NOT EXISTS customer_notice text;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_zone_id uuid REFERENCES public.delivery_zones(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_orders_delivery_zone_capacity
  ON public.orders (delivery_zone_id, scheduled_at, created_at)
  WHERE status NOT IN ('cancelled', 'refunded');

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
  v_zone public.delivery_zones%ROWTYPE;
  v_delivery_time timestamptz;
  v_local_time timestamp;
  v_order_count integer;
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
    SELECT z.* INTO v_zone
    FROM public.delivery_zones z
    WHERE z.is_serviceable = true
      AND (z.paused_until IS NULL OR z.paused_until <= now())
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
    ORDER BY z.priority DESC,
      6371 * 2 * asin(
        sqrt(
          power(sin(radians(v_lat - z.latitude) / 2), 2) +
          cos(radians(v_lat)) * cos(radians(z.latitude)) *
          power(sin(radians(v_lng - z.longitude) / 2), 2)
        )
      ) ASC,
      z.sort_order ASC
    LIMIT 1;
  END IF;

  IF v_zone.id IS NULL AND v_pin ~ '^[0-9]{6}$' THEN
    SELECT z.* INTO v_zone
    FROM public.delivery_zones z
    WHERE z.is_serviceable = true
      AND (z.paused_until IS NULL OR z.paused_until <= now())
      AND z.pincode = v_pin
    ORDER BY z.priority DESC, z.sort_order ASC
    LIMIT 1;
  END IF;

  IF v_zone.id IS NULL THEN
    RAISE EXCEPTION 'This address is outside our delivery area';
  END IF;

  IF COALESCE(NEW.subtotal, 0) < COALESCE(v_zone.minimum_order_value, 0) THEN
    RAISE EXCEPTION 'The minimum product total for this delivery area is ₹%', v_zone.minimum_order_value;
  END IF;

  v_delivery_time := COALESCE(NEW.scheduled_at, now());
  v_local_time := v_delivery_time AT TIME ZONE 'Asia/Kolkata';

  IF array_length(v_zone.operating_days, 1) IS NOT NULL
     AND NOT (EXTRACT(DOW FROM v_local_time)::integer = ANY(v_zone.operating_days)) THEN
    RAISE EXCEPTION 'This delivery area is closed on the selected day';
  END IF;

  IF v_zone.opens_at IS NOT NULL AND v_zone.closes_at IS NOT NULL
     AND v_local_time::time NOT BETWEEN v_zone.opens_at AND v_zone.closes_at THEN
    RAISE EXCEPTION 'This delivery area is closed at the selected time';
  END IF;

  IF v_zone.daily_order_capacity IS NOT NULL AND v_zone.auto_pause_when_full THEN
    SELECT count(*) INTO v_order_count
    FROM public.orders o
    WHERE o.delivery_zone_id = v_zone.id
      AND o.status NOT IN ('cancelled', 'refunded')
      AND (COALESCE(o.scheduled_at, o.created_at) AT TIME ZONE 'Asia/Kolkata')::date = v_local_time::date;
    IF v_order_count >= v_zone.daily_order_capacity THEN
      RAISE EXCEPTION 'This delivery area has reached today''s order capacity';
    END IF;
  END IF;

  NEW.delivery_zone_id := v_zone.id;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_order_delivery_coverage() FROM PUBLIC, anon, authenticated;

COMMENT ON COLUMN public.delivery_zones.priority IS 'Admin-defined precedence when delivery zones overlap; higher values win.';
COMMENT ON COLUMN public.delivery_zones.operating_days IS 'India-local days of week, Sunday=0 through Saturday=6.';
COMMENT ON COLUMN public.orders.delivery_zone_id IS 'Matched delivery zone snapshot reference assigned by the coverage trigger.';