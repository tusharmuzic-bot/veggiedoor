-- Shop Operating Hours (single row 'general')
CREATE TABLE IF NOT EXISTS public.shop_operating_hours (
  key text PRIMARY KEY DEFAULT 'general',
  is_open boolean NOT NULL DEFAULT true,
  weekly_schedule jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.shop_operating_hours TO anon, authenticated;
GRANT ALL ON public.shop_operating_hours TO service_role;
GRANT SELECT, UPDATE ON public.shop_operating_hours TO authenticated;
ALTER TABLE public.shop_operating_hours ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read hours" ON public.shop_operating_hours FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins manage hours" ON public.shop_operating_hours FOR ALL TO authenticated 
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Delivery Slots
CREATE TABLE IF NOT EXISTS public.delivery_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  capacity integer NOT NULL DEFAULT 10,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0
);
GRANT SELECT ON public.delivery_slots TO anon, authenticated;
GRANT ALL ON public.delivery_slots TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_slots TO authenticated;
ALTER TABLE public.delivery_slots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read slots" ON public.delivery_slots FOR SELECT TO anon, authenticated USING (is_active);
CREATE POLICY "Admins manage slots" ON public.delivery_slots FOR ALL TO authenticated 
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Rider Availability
CREATE TABLE IF NOT EXISTS public.rider_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  is_online boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'busy', 'offline', 'on_delivery')),
  phone text,
  last_location jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rider_availability TO authenticated;
GRANT ALL ON public.rider_availability TO service_role;
ALTER TABLE public.rider_availability ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage riders" ON public.rider_availability FOR ALL TO authenticated 
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Dynamic Pricing Rules
CREATE TABLE IF NOT EXISTS public.dynamic_pricing_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  rule_type text NOT NULL CHECK (rule_type IN ('surge', 'area', 'base_fee')),
  multiplier numeric(5,2) DEFAULT 1.0,
  flat_fee numeric(10,2) DEFAULT 0.0,
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.dynamic_pricing_rules TO anon, authenticated;
GRANT ALL ON public.dynamic_pricing_rules TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.dynamic_pricing_rules TO authenticated;
ALTER TABLE public.dynamic_pricing_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read pricing" ON public.dynamic_pricing_rules FOR SELECT TO anon, authenticated USING (is_active);
CREATE POLICY "Admins manage pricing" ON public.dynamic_pricing_rules FOR ALL TO authenticated 
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Seed shop hours if not exists
INSERT INTO public.shop_operating_hours (key, is_open, weekly_schedule)
VALUES ('general', true, '{
  "monday": {"open": "09:00", "close": "21:00"},
  "tuesday": {"open": "09:00", "close": "21:00"},
  "wednesday": {"open": "09:00", "close": "21:00"},
  "thursday": {"open": "09:00", "close": "21:00"},
  "friday": {"open": "09:00", "close": "21:00"},
  "saturday": {"open": "10:00", "close": "22:00"},
  "sunday": {"open": "10:00", "close": "20:00"}
}'::jsonb)
ON CONFLICT (key) DO NOTHING;
