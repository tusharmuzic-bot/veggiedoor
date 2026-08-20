
-- Attach availability guard (function existed but was never attached)
DROP TRIGGER IF EXISTS trg_enforce_rider_availability_update ON public.rider_availability;
CREATE TRIGGER trg_enforce_rider_availability_update
BEFORE UPDATE ON public.rider_availability
FOR EACH ROW EXECUTE FUNCTION public.enforce_rider_availability_update();

CREATE OR REPLACE FUNCTION public.enforce_rider_availability_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL
     OR public.has_role(auth.uid(), 'admin'::app_role)
     OR public.has_role(auth.uid(), 'super_admin'::app_role) THEN
    RETURN NEW;
  END IF;

  NEW.kyc_status  := 'pending';
  NEW.kyc_notes   := NULL;
  NEW.approved_at := NULL;
  NEW.approved_by := NULL;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_rider_availability_insert ON public.rider_availability;
CREATE TRIGGER trg_enforce_rider_availability_insert
BEFORE INSERT ON public.rider_availability
FOR EACH ROW EXECUTE FUNCTION public.enforce_rider_availability_insert();

-- Bank details: riders may edit bank fields only, never verification state
CREATE OR REPLACE FUNCTION public.enforce_rider_bank_details_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL
     OR public.has_role(auth.uid(), 'admin'::app_role)
     OR public.has_role(auth.uid(), 'super_admin'::app_role) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.verification_status      := 'pending';
    NEW.verification_error       := NULL;
    NEW.external_beneficiary_id  := NULL;
    RETURN NEW;
  END IF;

  NEW.rider_id := OLD.rider_id;
  NEW.external_beneficiary_id := OLD.external_beneficiary_id;

  IF NEW.account_number_encrypted IS DISTINCT FROM OLD.account_number_encrypted
     OR NEW.ifsc_code IS DISTINCT FROM OLD.ifsc_code
     OR NEW.account_holder_name IS DISTINCT FROM OLD.account_holder_name
     OR NEW.bank_name IS DISTINCT FROM OLD.bank_name
     OR NEW.account_type IS DISTINCT FROM OLD.account_type THEN
    NEW.verification_status := 'pending';
    NEW.verification_error  := NULL;
  ELSE
    NEW.verification_status := OLD.verification_status;
    NEW.verification_error  := OLD.verification_error;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_rider_bank_details_write ON public.rider_bank_details;
CREATE TRIGGER trg_enforce_rider_bank_details_write
BEFORE INSERT OR UPDATE ON public.rider_bank_details
FOR EACH ROW EXECUTE FUNCTION public.enforce_rider_bank_details_write();
