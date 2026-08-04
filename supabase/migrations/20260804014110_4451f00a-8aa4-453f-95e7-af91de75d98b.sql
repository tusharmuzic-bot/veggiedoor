CREATE TABLE IF NOT EXISTS public.auth_login_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier text NOT NULL,
  ip_address text,
  user_agent text,
  success boolean NOT NULL DEFAULT false,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS auth_login_attempts_identifier_idx ON public.auth_login_attempts (identifier, created_at DESC);
CREATE INDEX IF NOT EXISTS auth_login_attempts_ip_idx ON public.auth_login_attempts (ip_address, created_at DESC);

GRANT ALL ON public.auth_login_attempts TO service_role;

ALTER TABLE public.auth_login_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view login attempts" ON public.auth_login_attempts;
CREATE POLICY "Admins can view login attempts"
ON public.auth_login_attempts
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

GRANT SELECT ON public.auth_login_attempts TO authenticated;