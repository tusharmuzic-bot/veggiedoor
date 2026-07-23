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
-- Run inside a transaction; nothing is persisted.

BEGIN;
-- Bypass the FK from public.user_roles -> auth.users for synthetic test uuids.
-- DDL is transactional in Postgres, so ROLLBACK restores the constraint.
ALTER TABLE public.user_roles DROP CONSTRAINT user_roles_user_id_fkey;

DO $$
DECLARE
  u_super uuid := gen_random_uuid();
  u_editor uuid := gen_random_uuid();
  u_ghost uuid := gen_random_uuid(); -- has no rows in user_roles at all
  got boolean;
BEGIN
  -- Seed: one super_admin, one content_editor, one user with no roles.
  INSERT INTO public.user_roles(user_id, role) VALUES
    (u_super, 'super_admin'),
    (u_editor, 'content_editor');

  -- 1) super_admin passes any role check for themselves.
  got := public.has_role(u_super, 'admin');
  IF NOT got THEN RAISE EXCEPTION 'FAIL: super_admin should satisfy has_role(_, admin)'; END IF;
  got := public.has_role(u_super, 'content_editor');
  IF NOT got THEN RAISE EXCEPTION 'FAIL: super_admin should satisfy has_role(_, content_editor)'; END IF;

  -- 2) content_editor is a content_editor, but NOT an admin, NOT a super_admin.
  got := public.has_role(u_editor, 'content_editor');
  IF NOT got THEN RAISE EXCEPTION 'FAIL: editor should satisfy has_role(_, content_editor)'; END IF;
  got := public.has_role(u_editor, 'admin');
  IF got THEN RAISE EXCEPTION 'FAIL: editor must NOT satisfy has_role(_, admin) just because a super_admin exists elsewhere'; END IF;
  got := public.has_role(u_editor, 'super_admin');
  IF got THEN RAISE EXCEPTION 'FAIL: editor must NOT satisfy has_role(_, super_admin)'; END IF;

  -- 3) A user with no rows in user_roles must fail every check, even with a
  --    super_admin present in the table. This is the core scoping guarantee.
  got := public.has_role(u_ghost, 'admin');
  IF got THEN RAISE EXCEPTION 'FAIL: ghost user must not gain admin from unrelated super_admin row'; END IF;
  got := public.has_role(u_ghost, 'customer');
  IF got THEN RAISE EXCEPTION 'FAIL: ghost user must not gain customer role'; END IF;
  got := public.has_role(u_ghost, 'super_admin');
  IF got THEN RAISE EXCEPTION 'FAIL: ghost user must not gain super_admin'; END IF;

  -- 4) NULL user_id must never satisfy any check.
  got := public.has_role(NULL, 'admin');
  IF got THEN RAISE EXCEPTION 'FAIL: NULL user_id must not satisfy has_role'; END IF;

  RAISE NOTICE 'OK: has_role scoping assertions passed';
END $$;

ROLLBACK;