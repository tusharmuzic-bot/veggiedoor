-- Fix linter issues for has_role and cleanup_expired_roles
REVOKE EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) FROM public;
REVOKE EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) FROM anon;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO service_role;

-- cleanup_expired_roles should ONLY be runnable by service_role (cron)
REVOKE EXECUTE ON FUNCTION public.cleanup_expired_roles() FROM public;
REVOKE EXECUTE ON FUNCTION public.cleanup_expired_roles() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_roles() TO service_role;

-- Ensure search_path is set for cleanup_expired_roles
ALTER FUNCTION public.cleanup_expired_roles() SET search_path = public;
