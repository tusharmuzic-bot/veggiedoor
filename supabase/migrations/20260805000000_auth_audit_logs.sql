CREATE TABLE IF NOT EXISTS public.auth_audit_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    identifier text NOT NULL,
    ip_address text NOT NULL,
    user_agent text,
    event_type text NOT NULL, -- 'signup_attempt', 'email_verification_sent', 'email_verified'
    success boolean NOT NULL DEFAULT true,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamptz DEFAULT now()
);

GRANT SELECT ON public.auth_audit_logs TO authenticated;
GRANT ALL ON public.auth_audit_logs TO service_role;

ALTER TABLE public.auth_audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view all audit logs"
ON public.auth_audit_logs
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Ensure auth_login_attempts also has user_agent if not already there
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='auth_login_attempts' AND column_name='user_agent') THEN
        ALTER TABLE public.auth_login_attempts ADD COLUMN user_agent text;
    END IF;
END $$;
