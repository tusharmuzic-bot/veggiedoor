# Plan - Rider Management & Verification

## 1. Admin Features
- Create a new tab in `src/routes/admin.logistics.tsx` for "Rider Directory".
- This view will list all delivery partners with:
  - Name and Phone.
  - Signup Date (created_at).
  - Onboarding Stage (from profile metadata).
  - Photo status (link to view photo if present).
- Implement server function `getAllRiders` to fetch this data securely.

## 2. RBAC & Redirection Verification
- Use Playwright to verify that a user with the `rider` role:
  - Is redirected from `/` to `/rider/dashboard`.
  - Is redirected from `/admin` to `/rider/dashboard`.
  - Cannot see admin/storefront links in their layout.

## 3. Order Assignment & Notification Verification
- Use Playwright to:
  - Sign up a new test rider.
  - Admin assigns an order to this rider.
  - Verify the rider receives a real-time toast/notification on their dashboard.

## Technical Details
- Update `src/lib/rider.functions.ts` with `getAllRiders`.
- Modify `src/routes/admin.logistics.tsx` to include the `RiderDirectory` component.
- Ensure `rider_logs` and `profiles` are joined correctly to show onboarding progress.
