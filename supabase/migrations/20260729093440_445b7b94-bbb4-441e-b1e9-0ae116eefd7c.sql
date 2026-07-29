CREATE OR REPLACE FUNCTION public.enforce_order_payment_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;
  NEW.payment_status := 'pending';
  NEW.transaction_id := NULL;
  NEW.status := 'pending';
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_order_payment_insert ON public.orders;
CREATE TRIGGER trg_enforce_order_payment_insert
BEFORE INSERT ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.enforce_order_payment_on_insert();