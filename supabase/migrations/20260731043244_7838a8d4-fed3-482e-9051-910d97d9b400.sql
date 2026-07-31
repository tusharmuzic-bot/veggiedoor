REVOKE ALL ON public.notification_webhooks FROM anon;
REVOKE ALL ON public.admin_notifications FROM anon;
REVOKE ALL ON public.notifications FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_webhooks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notification_webhooks TO service_role;
GRANT ALL ON public.admin_notifications TO service_role;
GRANT ALL ON public.notifications TO service_role;