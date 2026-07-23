-- Make general site settings + haptics visible to the storefront (anon).
-- Without is_public=true, the "Public reads public settings" policy hides
-- the row and CMS edits appear to not propagate to the live site.

UPDATE public.site_settings SET is_public = true WHERE key IN ('general','haptics');

-- Default new rows to public so admins don't have to remember the flag.
ALTER TABLE public.site_settings ALTER COLUMN is_public SET DEFAULT true;