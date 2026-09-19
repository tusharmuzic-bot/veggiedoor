CREATE TABLE IF NOT EXISTS public.delivery_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  pincode text NOT NULL,
  eta_window text NOT NULL,
  delivery_mode text NOT NULL DEFAULT 'instant' CHECK (delivery_mode IN ('instant','scheduled')),
  is_serviceable boolean NOT NULL DEFAULT true,
  delivery_fee_override numeric(10,2),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS delivery_zones_pincode_idx ON public.delivery_zones (pincode);

GRANT SELECT ON public.delivery_zones TO anon;
GRANT SELECT ON public.delivery_zones TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.delivery_zones TO authenticated;
GRANT ALL ON public.delivery_zones TO service_role;

ALTER TABLE public.delivery_zones ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read serviceable delivery zones" ON public.delivery_zones;
CREATE POLICY "Public read serviceable delivery zones"
ON public.delivery_zones FOR SELECT TO anon, authenticated
USING (is_serviceable = true);

DROP POLICY IF EXISTS "Admins read all delivery zones" ON public.delivery_zones;
CREATE POLICY "Admins read all delivery zones"
ON public.delivery_zones FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'super_admin')
  OR public.has_role(auth.uid(), 'delivery_manager')
);

DROP POLICY IF EXISTS "Admins manage delivery zones" ON public.delivery_zones;
CREATE POLICY "Admins manage delivery zones"
ON public.delivery_zones FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'super_admin')
  OR public.has_role(auth.uid(), 'delivery_manager')
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'super_admin')
  OR public.has_role(auth.uid(), 'delivery_manager')
);

CREATE OR REPLACE FUNCTION public.touch_delivery_zones_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.touch_delivery_zones_updated_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_delivery_zones_touch ON public.delivery_zones;
CREATE TRIGGER trg_delivery_zones_touch
BEFORE UPDATE ON public.delivery_zones
FOR EACH ROW EXECUTE FUNCTION public.touch_delivery_zones_updated_at();

INSERT INTO public.delivery_zones (name, slug, pincode, eta_window, delivery_mode, sort_order) VALUES
('Gandhi Nagar','gandhi-nagar','180004','60–90 min','instant',1),
('Trikuta Nagar','trikuta-nagar','180012','60–90 min','instant',2),
('Channi Himmat','channi-himmat','180015','90–120 min','instant',3),
('Bahu Fort','bahu-fort','180006','90–120 min','instant',4),
('Talab Tillo','talab-tillo','180002','60–90 min','instant',5),
('Rehari Colony','rehari-colony','180005','60–90 min','instant',6),
('Janipur','janipur','180007','90–120 min','instant',7),
('Bakshi Nagar','bakshi-nagar','180001','60–90 min','instant',8),
('Sainik Colony','sainik-colony','180011','90–120 min','instant',9),
('Nanak Nagar','nanak-nagar','180004','60–90 min','instant',10),
('Digiana','digiana','180010','120 min','instant',11),
('Greater Kailash','greater-kailash','180011','90 min','instant',12),
('Roop Nagar','roop-nagar','180013','90 min','instant',13),
('Sarwal','sarwal','180005','60–90 min','instant',14),
('Shastri Nagar','shastri-nagar','180004','60–90 min','instant',15),
('Paloura','paloura','181121','120 min','instant',16),
('Miran Sahib','miran-sahib','181101','120–150 min','scheduled',17),
('R.S. Pura','rs-pura','181102','150 min','scheduled',18),
('Bishnah','bishnah','181132','150 min','scheduled',19),
('Akhnoor','akhnoor','181201','180 min','scheduled',20),
('Nagrota','nagrota','181221','120 min','instant',21),
('Samba','samba','184121','180 min','scheduled',22)
ON CONFLICT (slug) DO NOTHING;