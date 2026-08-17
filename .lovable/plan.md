# Plan - Rider Financial System Enhancement & E2E Validation

## 1. Security & RBAC Enhancements
- Enhance RLS policies for `rider_wallets` and `rider_withdrawals` to ensure riders can only see their own data, while admins can see all.
- Verify that `getAllRiderEarnings` server function properly checks for admin roles before returning data.
- Ensure `getRiderWallet` and `getRiderWithdrawals` are strictly scoped to `context.userId`.

## 2. Admin UI Improvements
- In `RiderEarningsPanel`, add a visual flag (e.g., an "Attention" badge or pulse effect) for withdrawal requests that are in the `approved` status but not yet `completed` (Paid).
- Add a specific section or filter for "Action Required" payouts.

## 3. E2E Verification Script
- Create a Playwright script to:
  1. Sign up a new test rider.
  2. Complete onboarding for the rider.
  3. Place a test order and assign it to this rider (as admin).
  4. Mark the order as delivered (as rider) to trigger commission.
  5. Verify the ₹40 commission appears in the rider's wallet.
  6. Request a withdrawal (as rider).
  7. Approve the withdrawal (as admin).
  8. Verify the withdrawal status changes to `approved` in admin view.
  9. Mark the withdrawal as paid (as admin).
  10. Verify it moves to history and leaves the "Pending" list.
  11. Verify a second rider account cannot see the first rider's wallet or requests.

## Technical Details
- Tables: `rider_wallets`, `rider_withdrawals`.
- Server Functions: `src/lib/rider.functions.ts`.
- Admin Page: `src/routes/admin.logistics.tsx`.
- Test Script: `/tmp/browser/verify_rider_finance.py`.
