
-- Add fields to track challenge verification
ALTER TABLE public.auth_login_attempts 
ADD COLUMN IF NOT EXISTS challenge_verified boolean DEFAULT false;

-- Create a simple metrics table for security monitoring
CREATE TABLE IF NOT EXISTS public.security_metrics (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    metric_name text NOT NULL, -- e.g. 'login_attempt', 'login_rate_limit', 'login_lockout', 'login_challenge_shown'
    metric_value integer DEFAULT 1,
    metadata jsonb DEFAULT '{}',
    created_at timestamptz DEFAULT now()
);

-- Indices for performance on admin dashboard
CREATE INDEX IF NOT EXISTS idx_security_metrics_name_date ON public.security_metrics(metric_name, created_at);
CREATE INDEX IF NOT EXISTS idx_auth_login_attempts_email ON public.auth_login_attempts(identifier);
CREATE INDEX IF NOT EXISTS idx_auth_login_attempts_ip ON public.auth_login_attempts(ip_address);

-- RBAC
GRANT SELECT ON public.auth_login_attempts TO authenticated;
GRANT ALL ON public.auth_login_attempts TO service_role;

GRANT SELECT, INSERT ON public.security_metrics TO authenticated;
GRANT ALL ON public.security_metrics TO service_role;

-- RLS for auth_login_attempts: only admins can read all
ALTER TABLE public.auth_login_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can view all login attempts"
ON public.auth_login_attempts
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- RLS for security_metrics: only admins can read all
ALTER TABLE public.security_metrics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can view all metrics"
ON public.security_metrics
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Authenticated can insert metrics"
ON public.security_metrics
FOR INSERT
TO authenticated
WITH CHECK (true);
