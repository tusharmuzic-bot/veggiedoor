CREATE OR REPLACE FUNCTION public.mark_delivery_unread(_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  UPDATE public.notification_deliveries
     SET opened_at = NULL,
         clicked_at = NULL,
         dismissed_at = NULL
   WHERE id = _id AND user_id = auth.uid();
END $$;

REVOKE ALL ON FUNCTION public.mark_delivery_unread(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_delivery_unread(uuid) TO authenticated;