DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'newsletter_status') THEN
        CREATE TYPE public.newsletter_status AS ENUM ('pending', 'active', 'unsubscribed');
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.newsletter_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL UNIQUE,
    status public.newsletter_status NOT NULL DEFAULT 'pending',
    verified_at TIMESTAMPTZ,
    verification_token TEXT,
    ip_address TEXT,
    last_attempt_at TIMESTAMPTZ DEFAULT now(),
    created_at TIMESTAMPTZ DEFAULT now(),
    unsubscribed_at TIMESTAMPTZ,
    metadata JSONB DEFAULT '{}'::jsonb
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.newsletter_subscriptions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.newsletter_subscriptions TO service_role;
GRANT INSERT ON public.newsletter_subscriptions TO anon;
GRANT SELECT ON public.newsletter_subscriptions TO anon;

ALTER TABLE public.newsletter_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can manage all subscriptions" ON public.newsletter_subscriptions;
CREATE POLICY "Admins can manage all subscriptions"
ON public.newsletter_subscriptions
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

DROP POLICY IF EXISTS "Public can insert subscriptions" ON public.newsletter_subscriptions;
CREATE POLICY "Public can insert subscriptions"
ON public.newsletter_subscriptions
FOR INSERT
TO anon
WITH CHECK (true);

DROP POLICY IF EXISTS "Public can view their own status" ON public.newsletter_subscriptions;
CREATE POLICY "Public can view their own status"
ON public.newsletter_subscriptions
FOR SELECT
TO anon
USING (true);