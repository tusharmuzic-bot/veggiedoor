ALTER TABLE public.delivery_zones
  ADD COLUMN IF NOT EXISTS latitude double precision,
  ADD COLUMN IF NOT EXISTS longitude double precision,
  ADD COLUMN IF NOT EXISTS radius_km numeric(6,2) DEFAULT 3;

ALTER TABLE public.addresses
  ADD COLUMN IF NOT EXISTS zone_id uuid REFERENCES public.delivery_zones(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.delivery_zones.latitude IS 'Centre latitude for map-based delivery coverage.';
COMMENT ON COLUMN public.delivery_zones.longitude IS 'Centre longitude for map-based delivery coverage.';
COMMENT ON COLUMN public.delivery_zones.radius_km IS 'Delivery radius in kilometres; PIN-code matching remains the fallback when centre coordinates are absent.';
COMMENT ON COLUMN public.addresses.zone_id IS 'Delivery zone selected by the latest coverage check.';

ALTER TABLE public.delivery_zones
  ADD CONSTRAINT delivery_zones_latitude_range CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  ADD CONSTRAINT delivery_zones_longitude_range CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  ADD CONSTRAINT delivery_zones_radius_positive CHECK (radius_km IS NULL OR radius_km > 0);

CREATE INDEX IF NOT EXISTS addresses_zone_id_idx ON public.addresses(zone_id);