UPDATE site_content 
SET value = jsonb_set(
  value, 
  '{en,what_is_it}', 
  '"Implement cache-control headers for all /assets/chunk files so browsers don’t reuse stale bundles across deployments. Add a short runbook that explains how to rollback safely while avoiding blank screens caused by cached dynamic imports. Add a deployment version check in the client that compares the latest asset/version info from the server and prompts me to refresh when a new build is detected. Set up logging and alerting for failed requests to /assets/routes-*.js and other chunk files so I can be notified quickly when blank screens are happening."'
)
WHERE key IN ('security_docs_session', 'security_docs_session_draft');