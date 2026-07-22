
-- 1. Harden site_visits: trigger enforces user_id integrity beyond RLS
CREATE OR REPLACE FUNCTION public.enforce_site_visits_user_id()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    NEW.user_id := NULL;
  ELSE
    NEW.user_id := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_site_visits_user_id ON public.site_visits;
CREATE TRIGGER trg_enforce_site_visits_user_id
  BEFORE INSERT OR UPDATE ON public.site_visits
  FOR EACH ROW EXECUTE FUNCTION public.enforce_site_visits_user_id();

-- 2. Split combined storage public read policy into per-bucket policies
DROP POLICY IF EXISTS "Public can read veggiedoor buckets" ON storage.objects;

CREATE POLICY "Public read cms-media"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'cms-media');

CREATE POLICY "Public read product-images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'product-images');
