-- Update user_roles to support expiration and track status
ALTER TABLE public.user_roles 
ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'accepted' CHECK (status IN ('sent', 'accepted', 'expired', 'revoked')),
ADD COLUMN IF NOT EXISTS invited_at TIMESTAMPTZ DEFAULT now();

-- Ensure service_role can do anything
GRANT ALL ON public.user_roles TO service_role;

-- Grant select to authenticated for their own roles
GRANT SELECT ON public.user_roles TO authenticated;

-- Function to revoke expired roles automatically
CREATE OR REPLACE FUNCTION public.cleanup_expired_roles()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.user_roles
  SET status = 'expired'
  WHERE expires_at < now()
    AND status = 'accepted';
END;
$$;
