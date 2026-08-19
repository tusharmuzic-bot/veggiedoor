# Plan: Disable Customer Data Export and Enhance Privacy UI

The "Your data" export section has already been removed from the frontend. This plan ensures the backend is fully secured, authorization is verified, and the UI is updated to provide clear privacy information to the user.

## Proposed Changes

### Backend Security
- Verify no active `export_data` or `json_export` endpoints exist in `src/routes/api/`.
- If found, remove or restrict them to `service_role` only.

### UI Enhancements
- Update `src/routes/_authenticated/account.security.tsx` to include a professional "Data & Privacy" section explaining how data requests are handled, replacing the old export button.
- Link to the privacy policy for transparency.

### Automated Verification
- Update `tests/e2e/customer_content_safety.spec.ts` to assert that the "Your data" section and export buttons are absent.
- Add checks for the presence of the new "Data & Privacy" section.

### Access Control
- Audit `src/lib/admin.functions.ts` and `src/lib/admin-customers.functions.ts` to ensure admin-level export functions strictly require the `admin` or `super_admin` role.

## Technical Details
- Frontend: Replace the `GlassPanel` for data export with an informational panel.
- E2E: Use Playwright to verify element absence (`toBeHidden` or `toBeNull`).
- Security: Ensure `createServerFn` for any administrative exports uses the `requireAdmin` middleware.
