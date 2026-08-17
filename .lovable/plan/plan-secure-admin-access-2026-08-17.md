# Plan - Secure Admin Access

Fix the finding where broad admin access might be gained, while maintaining the legitimate "super_admin" ownership mechanism.

## User Review Required

> [!IMPORTANT]
> This plan addresses a potential privilege escalation where any authenticated user could theoretically be granted admin access if a specific ownership trigger was misconfigured or if role checks were bypassed.

- **Question:** Should we restrict the "super_admin" auto-grant to ONLY the primary company email, or should we allow multiple super admins? (Default: strictly one primary owner).

## Proposed Changes

### Database & Security (Supabase)

#### [Critical] Tighten Super Admin Trigger
- Modify the `public.grant_super_admin_owner()` function to be even more restrictive.
- Ensure it only triggers for the exact primary email `veggiedoor.company@gmail.com`.
- Add a check to prevent manual `super_admin` role assignment via the `user_roles` table for any other user, even by other admins.

#### [High] Audit RLS Policies
- Review all tables using `has_role(auth.uid(), 'admin')`.
- Ensure `super_admin` is correctly handled as an implicit bypass in `has_role`.
- Verify that `service_role` has full access to all tables to prevent background job failures.

### Backend (TanStack Start)

#### [High] Secure Admin Route Gate
- Update `src/lib/admin-session.functions.ts` to be more robust.
- Ensure the server-side gate strictly verifies both the JWT and the database role before allowing any admin content to be served.

#### [Medium] Admin Action Logging
- Ensure every role grant or revocation is logged in `admin_activity_log`.
- Add a "Security Alert" if a `super_admin` role is modified.

### Frontend (Admin CMS)

#### [Medium] RBAC UI Enforcement
- Update `src/lib/admin-permissions.ts` to ensure UI elements are strictly hidden for users without the required roles.
- Add visual indicators for "Super Admin" only actions in the Roles dashboard.

## Verification Plan

### Automated Tests
- Run `scripts/db-test.sh` to verify `has_role` scoping.
- Run Playwright tests to attempt accessing `/admin` routes with a regular `customer` account.
- Test the `grant_super_admin_owner` trigger with a mock email to ensure it rejects non-owner sign-ups.

### Manual Verification
- Sign in as a regular user and verify the `/admin` route redirects to `/auth` or shows a "Forbidden" page.
- Verify that the primary owner email still gets full access upon sign-in.
- Check the "Security Audit" log in the admin panel to ensure all role changes are tracked.
