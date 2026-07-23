-- Regression tests for public.has_role(uuid, app_role) scoping.
--
-- These assertions verify that the super_admin fallback in has_role does NOT
-- leak across users. Historical bug hypothesis (false-positive scanner claim):
-- if any row anywhere has role='super_admin', has_role() would return true
-- for every caller. That was never true (parens are explicit and AND binds
-- tighter than OR), but we lock it down with automated assertions here so a
-- future refactor of the function or of user_roles cannot silently reintroduce
-- the failure mode.
--
-- Read-only. Runs against real seeded rows in public.user_roles. Skips
-- gracefully (RAISE NOTICE 'SKIP') on environments with no super_admin row
-- so a fresh clone doesn't fail CI before the owner is provisioned.

DO $$
DECLARE
  u_super uuid;
  u_customer uuid;
  u_ghost uuid := gen_random_uuid();
  got boolean;
BEGIN
  SELECT user_id INTO u_super FROM public.user_roles WHERE role='super_admin' LIMIT 1;
  SELECT user_id INTO u_customer
    FROM public.user_roles
    WHERE role='customer'
      AND user_id NOT IN (SELECT user_id FROM public.user_roles WHERE role IN ('admin','super_admin'))
    LIMIT 1;

  IF u_super IS NULL THEN
    RAISE NOTICE 'SKIP: no super_admin row in user_roles; scoping test needs at least one.';
    RETURN;
  END IF;

  -- 1) super_admin satisfies every role check for themselves.
  got := public.has_role(u_super, 'admin');
  IF NOT got THEN RAISE EXCEPTION 'FAIL: super_admin should satisfy has_role(_, admin)'; END IF;
  got := public.has_role(u_super, 'content_editor');
  IF NOT got THEN RAISE EXCEPTION 'FAIL: super_admin should satisfy has_role(_, content_editor) via fallback'; END IF;

  -- 2) A plain customer (no admin/super_admin rows) must remain a customer only.
  IF u_customer IS NOT NULL THEN
    got := public.has_role(u_customer, 'customer');
    IF NOT got THEN RAISE EXCEPTION 'FAIL: customer should satisfy has_role(_, customer)'; END IF;
    got := public.has_role(u_customer, 'admin');
    IF got THEN RAISE EXCEPTION 'FAIL: customer must NOT satisfy has_role(_, admin) despite a super_admin existing elsewhere'; END IF;
    got := public.has_role(u_customer, 'super_admin');
    IF got THEN RAISE EXCEPTION 'FAIL: customer must NOT satisfy has_role(_, super_admin)'; END IF;
  ELSE
    RAISE NOTICE 'INFO: no plain customer row available; skipped negative-scoping assertion';
  END IF;

  -- 3) A random uuid absent from user_roles must fail every check.
  --    This is the core "super_admin does not leak across users" guarantee.
  got := public.has_role(u_ghost, 'admin');
  IF got THEN RAISE EXCEPTION 'FAIL: unrelated uuid must not gain admin from another user''s super_admin row'; END IF;
  got := public.has_role(u_ghost, 'customer');
  IF got THEN RAISE EXCEPTION 'FAIL: unrelated uuid must not gain customer role'; END IF;
  got := public.has_role(u_ghost, 'super_admin');
  IF got THEN RAISE EXCEPTION 'FAIL: unrelated uuid must not gain super_admin'; END IF;

  -- 4) NULL user_id must never satisfy any check.
  got := public.has_role(NULL, 'admin');
  IF got THEN RAISE EXCEPTION 'FAIL: NULL user_id must not satisfy has_role'; END IF;

  RAISE NOTICE 'OK: has_role scoping assertions passed';
END $$;