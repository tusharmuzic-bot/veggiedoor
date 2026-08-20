CREATE OR REPLACE FUNCTION public.enforce_order_customer_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF public.has_role(auth.uid(), 'admin'::app_role)
     OR public.has_role(auth.uid(), 'super_admin'::app_role) THEN
    RETURN NEW;
  END IF;

  -- Identity / immutable columns: never rewritable by a non-admin actor.
  NEW.id                   := OLD.id;
  NEW.user_id              := OLD.user_id;
  NEW.created_at           := OLD.created_at;
  NEW.order_number         := OLD.order_number;
  NEW.invoice_number       := OLD.invoice_number;
  NEW.payment_status       := OLD.payment_status;
  NEW.payment_method       := OLD.payment_method;
  NEW.transaction_id       := OLD.transaction_id;
  NEW.delivery_otp         := OLD.delivery_otp;
  NEW.otp_expires_at       := OLD.otp_expires_at;
  NEW.otp_attempts         := OLD.otp_attempts;
  NEW.otp_locked_until     := OLD.otp_locked_until;
  NEW.otp_verified_at      := OLD.otp_verified_at;
  NEW.rider_commission     := OLD.rider_commission;
  NEW.rider_payment_status := OLD.rider_payment_status;
  NEW.driver_id            := OLD.driver_id;
  NEW.refund_status        := OLD.refund_status;
  NEW.refund_amount        := OLD.refund_amount;
  NEW.scheduled_at         := OLD.scheduled_at;

  -- Server-side totals recomputation runs as the acting user inside a trigger.
  -- It may only adjust monetary columns; everything else stays pinned above.
  IF current_setting('app.totals_recompute', true) = '1' THEN
    RETURN NEW;
  END IF;

  NEW.subtotal     := OLD.subtotal;
  NEW.delivery_fee := OLD.delivery_fee;
  NEW.platform_fee := OLD.platform_fee;
  NEW.taxes        := OLD.taxes;
  NEW.discount     := OLD.discount;
  NEW.total        := OLD.total;
  NEW.coupon_code  := OLD.coupon_code;

  IF OLD.driver_id IS NOT NULL AND OLD.driver_id = auth.uid() THEN
    -- Assigned rider: may only advance fulfilment status and attach delivery proof.
    NEW.delivery_type         := OLD.delivery_type;
    NEW.address_snapshot      := OLD.address_snapshot;
    NEW.notes                 := OLD.notes;
    NEW.special_instructions  := OLD.special_instructions;
    NEW.cancelled_at          := OLD.cancelled_at;
    NEW.cancellation_reason   := OLD.cancellation_reason;
    NEW.estimated_delivery_at := OLD.estimated_delivery_at;

    IF NEW.status IS DISTINCT FROM OLD.status
       AND NEW.status NOT IN ('preparing','packed','out_for_delivery','delivered') THEN
      RAISE EXCEPTION 'riders may only advance delivery status';
    END IF;

    IF NEW.status = 'delivered' AND OLD.status <> 'delivered' AND NEW.delivered_at IS NULL THEN
      NEW.delivered_at := now();
    ELSE
      NEW.delivered_at := OLD.delivered_at;
    END IF;

    RETURN NEW;
  END IF;

  -- Customer path: cancel-only, no fulfilment or proof edits.
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT (OLD.status IN ('pending','confirmed') AND NEW.status = 'cancelled') THEN
      RAISE EXCEPTION 'customers may only cancel a pending or confirmed order';
    END IF;
  END IF;

  NEW.delivery_type         := OLD.delivery_type;
  NEW.proof_photo_url       := OLD.proof_photo_url;
  NEW.proof_signature_url   := OLD.proof_signature_url;
  NEW.driver_name           := OLD.driver_name;
  NEW.driver_phone          := OLD.driver_phone;
  NEW.driver_vehicle        := OLD.driver_vehicle;
  NEW.delivered_by          := OLD.delivered_by;
  NEW.delivered_at          := OLD.delivered_at;
  NEW.address_snapshot      := OLD.address_snapshot;
  NEW.estimated_delivery_at := OLD.estimated_delivery_at;

  IF NEW.status = 'cancelled' AND OLD.status <> 'cancelled' THEN
    NEW.cancelled_at := COALESCE(NEW.cancelled_at, now());
  ELSE
    NEW.cancelled_at        := OLD.cancelled_at;
    NEW.cancellation_reason := OLD.cancellation_reason;
  END IF;

  RETURN NEW;
END;
$function$;