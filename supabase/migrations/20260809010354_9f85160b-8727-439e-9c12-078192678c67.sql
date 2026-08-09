CREATE OR REPLACE FUNCTION public.enforce_coupon_redemption_amount()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  o public.orders%ROWTYPE;
  c public.coupons%ROWTYPE;
BEGIN
  IF auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  IF auth.uid() IS NOT NULL THEN
    NEW.user_id := auth.uid();
  END IF;

  IF TG_OP = 'UPDATE' THEN
    -- Redemptions are immutable for non-admins.
    RETURN OLD;
  END IF;

  IF NEW.order_id IS NULL THEN
    RAISE EXCEPTION 'coupon_redemptions.order_id is required';
  END IF;

  SELECT * INTO o FROM public.orders WHERE id = NEW.order_id;
  IF NOT FOUND OR (auth.uid() IS NOT NULL AND o.user_id IS DISTINCT FROM auth.uid()) THEN
    RAISE EXCEPTION 'cannot record a redemption for another user''s order';
  END IF;

  IF NEW.coupon_id IS NOT NULL THEN
    SELECT * INTO c FROM public.coupons WHERE id = NEW.coupon_id;
    IF NOT FOUND
       OR o.coupon_code IS NULL
       OR upper(c.code) IS DISTINCT FROM upper(o.coupon_code) THEN
      RAISE EXCEPTION 'coupon does not match the order';
    END IF;
  END IF;

  -- Discount is always the server-computed amount stored on the order.
  NEW.discount_amount := GREATEST(COALESCE(o.discount, 0), 0);
  NEW.redeemed_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_coupon_redemption_amount ON public.coupon_redemptions;
CREATE TRIGGER trg_enforce_coupon_redemption_amount
BEFORE INSERT OR UPDATE ON public.coupon_redemptions
FOR EACH ROW EXECUTE FUNCTION public.enforce_coupon_redemption_amount();