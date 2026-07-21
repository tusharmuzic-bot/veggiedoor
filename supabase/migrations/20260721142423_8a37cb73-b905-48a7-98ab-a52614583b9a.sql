DROP POLICY IF EXISTS "Authenticated can manage cms-media" ON storage.objects;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon, PUBLIC;