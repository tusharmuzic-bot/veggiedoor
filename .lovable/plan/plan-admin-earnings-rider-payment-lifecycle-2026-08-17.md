# Plan - Admin Earnings & Rider Payment Lifecycle

Add an admin page for managing rider earnings and verifying the end-to-end payment request flow.

## User Review Required

> [!IMPORTANT]
> This plan implements a new admin page and verifies the rider payment lifecycle.

- **Admin Earnings Page**: A new dashboard for admins to track delivered orders, calculate commissions, and confirm rider payment requests.
- **Payment Lifecycle**: Verification of the flow from order assignment to rider payment confirmation.

## Proposed Changes

### Database & Backend
#### [DB Migration] Rider Payment Schema Enhancement
- Ensure `orders` table has `rider_commission` (numeric) and `rider_payment_status` (enum: 'pending', 'confirmed', 'paid').
- *Note: Previous turns already established these columns, I will verify and ensure consistency.*

#### [Server Functions] src/lib/rider.functions.ts
- Add `confirmPaymentAdmin` server function to mark rider payments as 'paid'.
- Add `getAllRiderEarnings` server function for the admin dashboard.

### Admin Dashboard
#### [New Route] src/routes/admin.earnings.tsx
- Create a new admin route for managing rider payouts.
- Display a list of riders with their "Owed" vs "Paid" balances.
- Detailed view of delivered orders per rider with individual payment status toggles.
- Bulk action to mark all 'confirmed' requests as 'paid'.

#### [Navigation] src/routes/admin.logistics.tsx
- Add a "Rider Earnings" tab or link to the new earnings page.

### End-to-End Verification
#### [Test Script] /tmp/browser/verify_earnings_flow.py
- Automate a test case:
  1. Admin assigns order to rider.
  2. Rider marks order as delivered.
  3. Rider requests payment from dashboard.
  4. Admin verifies the request appears on the new Earnings page.
  5. Admin marks payment as paid.
  6. Verify rider dashboard reflects the 'paid' status.

## Technical Details
- **Role Guards**: The new admin earnings page will be protected by the `admin` role check.
- **Real-time**: Use `supabase.channel` to ensure the admin view updates immediately when a rider clicks "Request Pay".
- **Commission Logic**: Currently ₹40 flat fee per delivery (hardcoded in `updateOrderStatusRider`).

## Verification Plan
- Run Playwright script to simulate the multi-role flow (Admin -> Rider -> Admin).
- Manually check the UI at `/admin/earnings`.
