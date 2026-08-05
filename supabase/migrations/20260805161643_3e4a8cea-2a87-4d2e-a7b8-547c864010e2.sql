UPDATE public.site_content 
SET value = jsonb_set(value, '{en,what_is_it}', '"Implement cache-control headers for all /assets/chunk files so browsers don’t reuse stale bundles across deployments."') 
WHERE key IN ('security_docs_session', 'security_docs_session_draft');