CREATE POLICY "Admins can view all wishlist items"
  ON public.wishlist_items
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));