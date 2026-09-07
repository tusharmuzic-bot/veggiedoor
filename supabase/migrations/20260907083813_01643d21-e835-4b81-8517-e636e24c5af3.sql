DO $$
DECLARE r RECORD;
BEGIN
  -- Revoke public execute on every trigger function in public schema
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prorettype = 'trigger'::regtype
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', r.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', r.sig);
  END LOOP;
END $$;

REVOKE ALL ON FUNCTION public.cleanup_expired_roles() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_roles() TO service_role;

REVOKE ALL ON FUNCTION public.recompute_order_totals(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.recompute_order_totals(uuid) TO service_role;

REVOKE ALL ON FUNCTION public.increment_payment_metric(text, uuid, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_payment_metric(text, uuid, bigint) TO service_role;

REVOKE ALL ON FUNCTION public.mask_account_number(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mask_account_number(text) TO service_role;

-- Keep app-facing routines working, but no wider than needed
REVOKE ALL ON FUNCTION public.publish_campaign(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.publish_campaign(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_order_rider_tracking(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_order_rider_tracking(uuid) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.validate_coupon(text, numeric, uuid, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.validate_coupon(text, numeric, uuid, numeric) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.update_rider_location(numeric, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_rider_location(numeric, numeric) TO authenticated, service_role;