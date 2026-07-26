-- Admin-writable tables MUST have every INSERT / UPDATE / DELETE policy
-- gated on public.has_role(auth.uid(), 'admin'). We enumerate the tables
-- the CMS mutates and assert at least one policy per mutating command
-- references has_role. Fails loud when a new admin-mutable table is
-- added without an admin-gated policy.
--
-- Run: psql -v ON_ERROR_STOP=1 -f db/tests/admin_rls_audit.sql
\set ON_ERROR_STOP on

DO $$
DECLARE
  admin_tables text[] := ARRAY[
    'products','categories','blog_posts','recipes','videos',
    'homepage_sections','coupons','nav_menus','nav_items',
    'site_settings','site_content','redirects','announcement_bar',
    'legal_pages','faqs','flash_sales','flash_sale_items','offers',
    'testimonials','page_seo','notification_campaigns','notification_webhooks',
    'sound_assets','media_files'
  ];
  t text;
  cmd text;
  ok_count int;
  fail_tables text[] := '{}';
  policy_count int;
BEGIN
  FOREACH t IN ARRAY admin_tables LOOP
    -- Skip tables that don't exist in this database.
    PERFORM 1 FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name = t;
    IF NOT FOUND THEN CONTINUE; END IF;

    -- Must have RLS enabled.
    PERFORM 1 FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = t AND c.relrowsecurity = true;
    IF NOT FOUND THEN
      fail_tables := fail_tables || (t || ' [RLS DISABLED]');
      CONTINUE;
    END IF;

    FOREACH cmd IN ARRAY ARRAY['INSERT','UPDATE','DELETE'] LOOP
      SELECT count(*) INTO policy_count FROM pg_policies
       WHERE schemaname = 'public' AND tablename = t
         AND (cmd = 'ALL' OR cmd = pg_policies.cmd OR pg_policies.cmd = 'ALL');
      IF policy_count = 0 THEN
        fail_tables := fail_tables || (t || ' [no ' || cmd || ' policy]');
        CONTINUE;
      END IF;

      SELECT count(*) INTO ok_count FROM pg_policies
       WHERE schemaname = 'public' AND tablename = t
         AND (pg_policies.cmd = cmd OR pg_policies.cmd = 'ALL')
         AND (
           COALESCE(qual, '')       ILIKE '%has_role%' OR
           COALESCE(with_check, '') ILIKE '%has_role%'
         );
      IF ok_count = 0 THEN
        fail_tables := fail_tables || (t || ' [' || cmd || ' policy does not check has_role]');
      END IF;
    END LOOP;
  END LOOP;

  IF array_length(fail_tables, 1) IS NOT NULL THEN
    RAISE EXCEPTION 'Admin RLS audit failed: %', array_to_string(fail_tables, E'\n  ');
  END IF;

  RAISE NOTICE 'Admin RLS audit passed for % tables.', array_length(admin_tables, 1);
END $$;