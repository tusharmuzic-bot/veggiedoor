CREATE OR REPLACE FUNCTION public.enforce_propagation_metrics_update()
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

  -- Pin identity / system-recorded fields.
  NEW.id         := OLD.id;
  NEW.actor_id   := OLD.actor_id;
  NEW.entity     := OLD.entity;
  NEW.entity_id  := OLD.entity_id;
  NEW.saved_at   := OLD.saved_at;
  NEW.created_at := OLD.created_at;

  -- Acknowledgement may only be set once, and the server times it.
  IF OLD.acked_at IS NOT NULL THEN
    NEW.acked_at := OLD.acked_at;
  ELSIF NEW.acked_at IS NOT NULL THEN
    NEW.acked_at := now();
  END IF;

  -- Derived metrics are always computed server-side.
  IF NEW.acked_at IS NULL THEN
    NEW.propagation_ms := NULL;
    NEW.breached := false;
  ELSE
    NEW.propagation_ms := GREATEST(0, (EXTRACT(EPOCH FROM (NEW.acked_at - NEW.saved_at)) * 1000)::bigint);
    NEW.breached := NEW.propagation_ms > 10000;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_enforce_propagation_metrics_update ON public.propagation_metrics;
CREATE TRIGGER trg_enforce_propagation_metrics_update
BEFORE UPDATE ON public.propagation_metrics
FOR EACH ROW EXECUTE FUNCTION public.enforce_propagation_metrics_update();

REVOKE ALL ON FUNCTION public.enforce_propagation_metrics_update() FROM PUBLIC, anon, authenticated;