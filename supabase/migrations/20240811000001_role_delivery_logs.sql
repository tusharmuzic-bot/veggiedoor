CREATE TABLE public.role_email_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_email TEXT NOT NULL,
    template_type TEXT NOT NULL, -- 'invitation', 'expiration', 'revocation'
    status TEXT NOT NULL DEFAULT 'queued', -- 'queued', 'sent', 'failed', 'bounced'
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    role_name TEXT NOT NULL,
    scheduled_for TIMESTAMPTZ,
    sent_at TIMESTAMPTZ,
    error_message TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

GRANT SELECT, INSERT, UPDATE ON public.role_email_logs TO authenticated;
GRANT ALL ON public.role_email_logs TO service_role;

ALTER TABLE public.role_email_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view all email logs"
ON public.role_email_logs
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Link to audit log via metadata or explicit foreign key if needed
-- For now, we'll use metadata to store the audit_id or vice versa
