CREATE OR REPLACE FUNCTION public.enforce_order_customer_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_allowed text[];
  v_col text;
  v_merged jsonb;
  v_is_rider boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF public.has_role(auth.uid(), 'admin'::app_role)
     OR public.has_role(auth.uid(), 'super_admin'::app_role) THEN
    RETURN NEW;
  END IF;

  -- Server-side totals recomputation: monetary columns only, identity pinned.
  IF current_setting('app.totals_recompute', true) = '1' THEN
    v_merged := to_jsonb(OLD);
    FOREACH v_col IN ARRAY ARRAY[
      'subtotal','discount','delivery_fee','platform_fee','taxes','total','updated_at'
    ] LOOP
      v_merged := jsonb_set(v_merged, ARRAY[v_col], to_jsonb(NEW) -> v_col);
    END LOOP;
    RETURN jsonb_populate_record(NEW, v_merged);
  END IF;

  v_is_rider := OLD.driver_id IS NOT NULL AND OLD.driver_id = auth.uid();

  IF v_is_rider THEN
    IF NEW.status IS DISTINCT FROM OLD.status
       AND NEW.status NOT IN ('preparing','packed','out_for_delivery','delivered') THEN
      RAISE EXCEPTION 'riders may only advance delivery status';
    END IF;
    v_allowed := ARRAY[
      'status','delivered_at','delivered_by','proof_photo_url','proof_signature_url','updated_at'
    ];
  ELSE
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF NOT (OLD.status IN ('pending','confirmed') AND NEW.status = 'cancelled') THEN
        RAISE EXCEPTION 'customers may only cancel a pending or confirmed order';
      END IF;
    END IF;
    v_allowed := ARRAY['status','cancelled_at','cancellation_reason','updated_at'];
  END IF;

  -- Strict allowlist: every other column is reverted to its stored value.
  v_merged := to_jsonb(OLD);
  FOREACH v_col IN ARRAY v_allowed LOOP
    v_merged := jsonb_set(v_merged, ARRAY[v_col], to_jsonb(NEW) -> v_col);
  END LOOP;
  NEW := jsonb_populate_record(NEW, v_merged);

  IF v_is_rider THEN
    IF NEW.status = 'delivered' AND OLD.status <> 'delivered' AND NEW.delivered_at IS NULL THEN
      NEW.delivered_at := now();
    ELSIF NEW.status <> 'delivered' THEN
      NEW.delivered_at := OLD.delivered_at;
    END IF;
  ELSE
    IF NEW.status = 'cancelled' AND OLD.status <> 'cancelled' THEN
      NEW.cancelled_at := COALESCE(NEW.cancelled_at, now());
    ELSE
      NEW.cancelled_at := OLD.cancelled_at;
      NEW.cancellation_reason := OLD.cancellation_reason;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;