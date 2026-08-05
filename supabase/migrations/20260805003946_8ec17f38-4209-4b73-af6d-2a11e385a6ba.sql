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

DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'auth_audit_logs' AND policyname = 'Admins can view all audit logs') THEN
        CREATE POLICY "Admins can view all audit logs"
        ON public.auth_audit_logs
        FOR SELECT
        TO authenticated
        USING (public.has_role(auth.uid(), 'admin'));
    END IF;
END $$;

DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='auth_login_attempts' AND column_name='user_agent') THEN
        ALTER TABLE public.auth_login_attempts ADD COLUMN user_agent text;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_auth_audit_logs_event_type ON public.auth_audit_logs(event_type);
CREATE INDEX IF NOT EXISTS idx_auth_audit_logs_ip_address ON public.auth_audit_logs(ip_address);
CREATE INDEX IF NOT EXISTS idx_auth_audit_logs_created_at ON public.auth_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_activity_log_action_auth ON public.admin_activity_log(action) WHERE action LIKE 'auth.%';
