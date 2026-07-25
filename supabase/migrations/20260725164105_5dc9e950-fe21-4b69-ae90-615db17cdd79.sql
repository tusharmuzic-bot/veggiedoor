-- 1) Tighten orders UPDATE RLS: customers can only flip status to 'cancelled'
DROP POLICY IF EXISTS "Users cancel own pending orders" ON public.orders;
CREATE POLICY "Users cancel own pending orders"
ON public.orders
FOR UPDATE
TO authenticated
USING (
  auth.uid() = user_id
  AND status IN ('pending','confirmed')
)
WITH CHECK (
  auth.uid() = user_id
  AND status = 'cancelled'
);

-- 2) Delivery-proof storage: replace fragile LIKE substring with exact path match
DROP POLICY IF EXISTS "Owners read delivery proof" ON storage.objects;
CREATE POLICY "Owners read delivery proof"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'delivery-proof'
  AND EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.user_id = auth.uid()
      AND (
        split_part(o.proof_photo_url, '/delivery-proof/', 2) = storage.objects.name
        OR split_part(o.proof_signature_url, '/delivery-proof/', 2) = storage.objects.name
      )
  )
);