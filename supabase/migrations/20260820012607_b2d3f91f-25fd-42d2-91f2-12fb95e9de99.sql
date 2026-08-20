DROP POLICY IF EXISTS "Public can view their own status" ON public.newsletter_subscriptions;
REVOKE SELECT ON public.newsletter_subscriptions FROM anon;