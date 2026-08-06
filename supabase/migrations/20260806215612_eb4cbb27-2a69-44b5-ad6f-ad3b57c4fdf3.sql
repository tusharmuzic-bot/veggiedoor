UPDATE public.site_content 
SET value = jsonb_set(
  value, 
  '{en,quick_example}', 
  '"Implement a cache-busting strategy (e.g., versioned og-image URLs) and explain how to force re-scrapes after metadata changes.   Verify that /public/og-image.png is reachable at an absolute production URL and add a quick debug page to test social scrapers."'
) 
WHERE key IN ('security_docs_session', 'security_docs_session_draft');

UPDATE public.site_content 
SET value = jsonb_set(
  value, 
  '{en,best_practices,7}', 
  '"Verify that /public/og-image.png is reachable publicly"'
) 
WHERE key IN ('security_docs_session', 'security_docs_session_draft');
