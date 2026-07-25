
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_otp text,
  ADD COLUMN IF NOT EXISTS otp_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS proof_photo_url text,
  ADD COLUMN IF NOT EXISTS proof_signature_url text,
  ADD COLUMN IF NOT EXISTS delivered_by text;

CREATE OR REPLACE FUNCTION public.trg_orders_lifecycle_timestamps()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'out_for_delivery' AND (OLD.status IS DISTINCT FROM NEW.status) AND NEW.delivery_otp IS NULL THEN
    NEW.delivery_otp := lpad(floor(random() * 1000000)::text, 6, '0');
  END IF;
  IF NEW.status = 'delivered' AND OLD.status IS DISTINCT FROM NEW.status AND NEW.delivered_at IS NULL THEN
    NEW.delivered_at := now();
  END IF;
  IF NEW.status = 'cancelled' AND OLD.status IS DISTINCT FROM NEW.status AND NEW.cancelled_at IS NULL THEN
    NEW.cancelled_at := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS orders_lifecycle_timestamps ON public.orders;
CREATE TRIGGER orders_lifecycle_timestamps
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.trg_orders_lifecycle_timestamps();

DROP POLICY IF EXISTS "Admins read delivery proof" ON storage.objects;
CREATE POLICY "Admins read delivery proof"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'delivery-proof' AND public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Owners read delivery proof" ON storage.objects;
CREATE POLICY "Owners read delivery proof"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'delivery-proof' AND EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.user_id = auth.uid()
        AND (o.proof_photo_url LIKE '%' || storage.objects.name || '%'
             OR o.proof_signature_url LIKE '%' || storage.objects.name || '%')
    )
  );

DROP POLICY IF EXISTS "Admins upload delivery proof" ON storage.objects;
CREATE POLICY "Admins upload delivery proof"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'delivery-proof' AND public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins update delivery proof" ON storage.objects;
CREATE POLICY "Admins update delivery proof"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'delivery-proof' AND public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins delete delivery proof" ON storage.objects;
CREATE POLICY "Admins delete delivery proof"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'delivery-proof' AND public.has_role(auth.uid(), 'admin'));
