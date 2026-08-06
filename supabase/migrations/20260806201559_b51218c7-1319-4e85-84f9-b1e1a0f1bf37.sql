UPDATE public.site_content 
SET value = jsonb_set(
  value, 
  '{en,what_is_it}', 
  '"Synchronize notification read states instantly. When a user reloads, the notification bar must accurately reflect unread alerts, ensuring already read messages are marked appropriately across sessions. Implement an automated test suite that opens every modal/drawer and verifies all text inputs keep focus while typing without being restored to close buttons."'
)
WHERE key IN ('security_docs_session', 'security_docs_session_draft');