-- 1) Orders: narrow rider update policy to delivery-progress statuses
DROP POLICY IF EXISTS "Riders update assigned orders" ON public.orders;
CREATE POLICY "Riders update assigned orders"
ON public.orders FOR UPDATE TO authenticated
USING (driver_id = auth.uid())
WITH CHECK (
  driver_id = auth.uid()
  AND status = ANY (ARRAY['confirmed','preparing','packed','out_for_delivery','delivered'])
);

-- 2) rider_availability: remove broad ALL policies, add column guard trigger
DROP POLICY IF EXISTS "Riders can manage own availability" ON public.rider_availability;
DROP POLICY IF EXISTS "Riders manage own availability" ON public.rider_availability;
DROP POLICY IF EXISTS "Riders can update own status" ON public.rider_availability;
DROP POLICY IF EXISTS "Riders update own availability" ON public.rider_availability;

CREATE POLICY "Riders update own availability"
ON public.rider_availability FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.enforce_rider_availability_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF public.has_role(auth.uid(), 'admin'::app_role)
     OR public.has_role(auth.uid(), 'super_admin'::app_role) THEN
    RETURN NEW;
  END IF;

  -- Non-admins may never change verification / approval state or identity
  NEW.user_id     := OLD.user_id;
  NEW.kyc_status  := OLD.kyc_status;
  NEW.kyc_notes   := OLD.kyc_notes;
  NEW.approved_at := OLD.approved_at;
  NEW.approved_by := OLD.approved_by;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_rider_availability_update ON public.rider_availability;
CREATE TRIGGER trg_enforce_rider_availability_update
BEFORE UPDATE ON public.rider_availability
FOR EACH ROW EXECUTE FUNCTION public.enforce_rider_availability_update();

-- 3) rider_withdrawals: riders cannot self-approve
DROP POLICY IF EXISTS "Riders can manage own withdrawals" ON public.rider_withdrawals;

CREATE POLICY "Riders can cancel own pending withdrawals"
ON public.rider_withdrawals FOR UPDATE TO authenticated
USING (auth.uid() = rider_id AND status = 'pending')
WITH CHECK (auth.uid() = rider_id AND status IN ('pending','cancelled'));

CREATE OR REPLACE FUNCTION public.enforce_rider_withdrawal_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF public.has_role(auth.uid(), 'admin'::app_role)
     OR public.has_role(auth.uid(), 'super_admin'::app_role) THEN
    RETURN NEW;
  END IF;

  NEW.rider_id           := OLD.rider_id;
  NEW.amount             := OLD.amount;
  NEW.approved_by        := OLD.approved_by;
  NEW.paid_by            := OLD.paid_by;
  NEW.payout_data        := OLD.payout_data;
  NEW.payout_date        := OLD.payout_date;
  NEW.external_payout_id := OLD.external_payout_id;

  IF NEW.status IS DISTINCT FROM OLD.status
     AND NOT (OLD.status = 'pending' AND NEW.status = 'cancelled') THEN
    RAISE EXCEPTION 'riders may only cancel a pending withdrawal';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_rider_withdrawal_update ON public.rider_withdrawals;
CREATE TRIGGER trg_enforce_rider_withdrawal_update
BEFORE UPDATE ON public.rider_withdrawals
FOR EACH ROW EXECUTE FUNCTION public.enforce_rider_withdrawal_update();