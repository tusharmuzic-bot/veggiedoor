# Plan - Privacy Audit Panel and E2E Rider Flow Validation

Implement a privacy audit dashboard for administrators to monitor access to sensitive rider financial data and perform an end-to-end validation of the rider lifecycle.

## User Review Required

> [!IMPORTANT]
> The privacy audit panel will display information about who (which administrators or roles) has access to `rider_wallets` and `rider_withdrawals` based on current RLS policies.

## Proposed Changes

### Database & Security
- Add a new `admin_privacy_audit` table to log when sensitive financial data is accessed by administrators (optional but recommended for high-compliance environments).
- For now, I will create a view or a server function that introspects the current RLS policies to satisfy the "who can read" requirement.

### Admin Dashboard (Logistics)
- Add a new "Privacy Audit" tab to the Logistics management page.
- Implement `PrivacyAuditPanel` component to list:
    - Tables: `rider_wallets`, `rider_withdrawals`.
    - Roles with access: `authenticated` (with RLS), `service_role`.
    - Specific RLS policy descriptions.
    - Recent access logs (if `admin_activity_log` contains relevant entries).

### E2E Validation (Playwright)
- Create `verify_full_rider_flow.py` to:
    1. Sign up a new rider.
    2. Place a storefront order.
    3. Admin: Assign order to the new rider.
    4. Rider: Mark order as delivered.
    5. Verify wallet balance increases by ₹40.
    6. Rider: Request withdrawal.
    7. Admin: Approve and complete withdrawal.
    8. Verify the order/payout leaves the "Live Tracking" view.

## Technical Details
- **Server Function**: `getPrivacyAuditData` in `src/lib/admin.functions.ts` to return RLS policy metadata.
- **Frontend**: Update `src/routes/admin.logistics.tsx` to include the new tab and panel.
- **RLS**: The UI will reflect the policies defined in the latest migrations (e.g., `20260817175902_0df4e070-f008-4fb0-a49d-ae045beb4dd5.sql`).

## Verification Plan
- Run the new Playwright script.
- Manually check the "Privacy Audit" tab in the admin logistics panel.
