-- Policy regression suite. Verifies the invariants that guard sensitive data
-- and RLS-driven access. Read-only: uses only SELECT + catalog queries and
-- does not mutate the database. Runs after has_role.test.sql in CI.
--
-- Each check raises an exception on failure so psql's ON_ERROR_STOP=1 fails
-- the CI job with a clear message.

DO $$
DECLARE
  n int;
  txt text;
BEGIN
  ---------------------------------------------------------------------------
  -- has_role invariants at runtime scale.
  ---------------------------------------------------------------------------
  -- Any random UUID that does not appear in user_roles must NOT satisfy
  -- has_role for admin, even though real super_admins exist.
  IF public.has_role(gen_random_uuid(), 'admin') THEN
    RAISE EXCEPTION 'REGRESSION: has_role leaks admin to unrelated uuid (super_admin fallback is unscoped)';
  END IF;
  IF public.has_role(gen_random_uuid(), 'super_admin') THEN
    RAISE EXCEPTION 'REGRESSION: has_role leaks super_admin to unrelated uuid';
  END IF;

  ---------------------------------------------------------------------------
  -- Roles table shape.
  ---------------------------------------------------------------------------
  -- Roles must live in a dedicated table, never on profiles.
  SELECT count(*) INTO n
  FROM information_schema.columns
  WHERE table_schema='public' AND table_name='profiles'
    AND column_name IN ('role','roles','is_admin','is_super_admin');
  IF n > 0 THEN
    RAISE EXCEPTION 'REGRESSION: profiles must not carry role columns (privilege escalation vector)';
  END IF;

  ---------------------------------------------------------------------------
  -- RLS must be enabled on every user-data table we care about.
  ---------------------------------------------------------------------------
  FOR txt IN
    SELECT unnest(ARRAY[
      'user_roles','profiles','orders','order_items','addresses',
      'notification_preferences','notification_snoozes','push_subscriptions',
      'notification_deliveries','site_visits','contact_messages','admin_activity_log'
    ])
  LOOP
    SELECT count(*) INTO n FROM pg_class c
      JOIN pg_namespace ns ON ns.oid=c.relnamespace
     WHERE ns.nspname='public' AND c.relname=txt AND c.relrowsecurity=true;
    IF n <> 1 THEN
      RAISE EXCEPTION 'REGRESSION: RLS is not enabled on public.% (or table missing)', txt;
    END IF;
  END LOOP;

  ---------------------------------------------------------------------------
  -- site_visits INSERT policy must strictly bind user_id to auth.uid().
  -- We accept either the tight `user_id IS NOT DISTINCT FROM auth.uid()`
  -- shape or an equivalent expression containing `auth.uid()`, but reject any
  -- policy that lacks an auth.uid() check entirely.
  ---------------------------------------------------------------------------
  SELECT pg_get_expr(polwithcheck, polrelid) INTO txt
  FROM pg_policy WHERE polrelid='public.site_visits'::regclass AND polcmd='a'
  LIMIT 1;
  IF txt IS NULL OR txt NOT LIKE '%auth.uid()%' THEN
    RAISE EXCEPTION 'REGRESSION: site_visits INSERT policy no longer scopes user_id to auth.uid()';
  END IF;

  ---------------------------------------------------------------------------
  -- user_roles is auth-only. It must NOT be readable/writable by anon.
  ---------------------------------------------------------------------------
  SELECT count(*) INTO n
  FROM information_schema.role_table_grants
  WHERE table_schema='public' AND table_name='user_roles'
    AND grantee='anon' AND privilege_type IN ('SELECT','INSERT','UPDATE','DELETE');
  IF n > 0 THEN
    RAISE EXCEPTION 'REGRESSION: public.user_roles must not grant privileges to anon';
  END IF;

  ---------------------------------------------------------------------------
  -- has_role must remain SECURITY DEFINER and pin search_path.
  ---------------------------------------------------------------------------
  SELECT count(*) INTO n
  FROM pg_proc p
   JOIN pg_namespace ns ON ns.oid=p.pronamespace
  WHERE ns.nspname='public' AND p.proname='has_role'
    AND p.prosecdef = true
    AND 'search_path=public' = ANY (COALESCE(p.proconfig, ARRAY[]::text[]));
  IF n < 1 THEN
    RAISE EXCEPTION 'REGRESSION: has_role must be SECURITY DEFINER with search_path=public';
  END IF;

  ---------------------------------------------------------------------------
  -- Customer inserts must start pending, while trusted settlement updates
  -- must be able to promote a verified Razorpay order to paid/confirmed.
  ---------------------------------------------------------------------------
  SELECT count(*) INTO n
  FROM pg_trigger t
  JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace ns ON ns.oid = c.relnamespace
  WHERE ns.nspname = 'public'
    AND c.relname = 'orders'
    AND t.tgname = 'trg_enforce_order_payment_insert'
    AND NOT t.tgisinternal;
  IF n <> 1 THEN
    RAISE EXCEPTION 'REGRESSION: customer order inserts are no longer forced to pending settlement';
  END IF;

  SELECT pg_get_functiondef(p.oid) INTO txt
  FROM pg_proc p
  JOIN pg_namespace ns ON ns.oid = p.pronamespace
  WHERE ns.nspname = 'public' AND p.proname = 'enforce_order_customer_update'
  LIMIT 1;
  IF txt IS NULL OR txt NOT LIKE '%IF auth.uid() IS NULL THEN%RETURN NEW;%' THEN
    RAISE EXCEPTION 'REGRESSION: trusted payment settlement updates are blocked by the customer order guard';
  END IF;

  RAISE NOTICE 'OK: policy regression suite passed';
END $$;