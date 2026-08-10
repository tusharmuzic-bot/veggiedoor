-- Add role email template fields to site_settings
-- We use a single 'role_email_templates' key for all role-related email configurations

-- First, ensure the site_settings table structure is ready (it should be, but let's be safe)
-- The application uses a JSONB 'value' column in site_settings.

-- No changes needed to schema if using JSONB, but let's seed default templates if they don't exist.
-- Actually, we'll just handle the presence in the UI and save to the 'role_email_templates' key.

-- Optional: Create a log table for email sends if it doesn't exist (already handled by admin_activity_log mostly)

-- Grant permissions (standard for public schema tables in this project)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_settings TO authenticated;
GRANT ALL ON public.site_settings TO service_role;
GRANT SELECT ON public.site_settings TO anon;

