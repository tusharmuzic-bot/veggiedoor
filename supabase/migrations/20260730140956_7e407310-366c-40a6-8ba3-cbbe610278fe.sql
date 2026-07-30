ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_payment_status_check;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_payment_status_check
  CHECK (payment_status IN ('pending', 'authorized', 'paid', 'refunded', 'failed'));

CREATE OR REPLACE FUNCTION public.enforce_order_customer_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Trusted backend/service-role writes have no end-user auth.uid() and may
  -- apply payment-provider settlement after cryptographic verification.
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'cannot change order owner';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT (OLD.status IN ('pending','confirmed') AND NEW.status = 'cancelled') THEN
      RAISE EXCEPTION 'customers may only cancel a pending or confirmed order';
    END IF;
  END IF;

  NEW.payment_status    := OLD.payment_status;
  NEW.payment_method    := OLD.payment_method;
  NEW.transaction_id    := OLD.transaction_id;
  NEW.subtotal          := OLD.subtotal;
  NEW.delivery_fee      := OLD.delivery_fee;
  NEW.discount          := OLD.discount;
  NEW.total             := OLD.total;
  NEW.coupon_code       := OLD.coupon_code;
  NEW.invoice_number    := OLD.invoice_number;
  NEW.order_number      := OLD.order_number;
  NEW.delivery_type     := OLD.delivery_type;
  NEW.delivery_slot     := OLD.delivery_slot;
  NEW.delivery_otp      := OLD.delivery_otp;
  NEW.otp_expires_at    := OLD.otp_expires_at;
  NEW.otp_attempts      := OLD.otp_attempts;
  NEW.otp_locked_until  := OLD.otp_locked_until;
  NEW.otp_verified_at   := OLD.otp_verified_at;
  NEW.proof_photo_url   := OLD.proof_photo_url;
  NEW.driver_name       := OLD.driver_name;
  NEW.driver_phone      := OLD.driver_phone;
  NEW.delivered_at      := OLD.delivered_at;
  NEW.address_snapshot  := OLD.address_snapshot;
  NEW.address_id        := OLD.address_id;

  IF NEW.status = 'cancelled' AND OLD.status <> 'cancelled' AND NEW.cancelled_at IS NULL THEN
    NEW.cancelled_at := now();
  ELSE
    NEW.cancelled_at := OLD.cancelled_at;
  END IF;

  RETURN NEW;
END;
$$;