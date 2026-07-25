CREATE OR REPLACE FUNCTION public.enforce_referral_credit_amount()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_default numeric(10,2) := 100;
BEGIN
  IF auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.credit_amount := v_default;
    NEW.status := 'pending';
    NEW.redeemed_by := NULL;
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.credit_amount := OLD.credit_amount;
    NEW.status := OLD.status;
    NEW.redeemed_by := OLD.redeemed_by;
    NEW.referrer_id := OLD.referrer_id;
    NEW.code := OLD.code;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_referrals_enforce_credit ON public.referrals;
CREATE TRIGGER trg_referrals_enforce_credit
BEFORE INSERT OR UPDATE ON public.referrals
FOR EACH ROW EXECUTE FUNCTION public.enforce_referral_credit_amount();