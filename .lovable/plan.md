# Plan - Admin Payout Dashboard, Refunds & Disputes

Implement a comprehensive admin management system for payouts, customer refunds, and rider disputes.

## Proposed Changes

### Database Schema
- Create `order_refunds` table for tracking customer refund requests.
- Create `rider_disputes` table for tracking payment-related disputes from delivery partners.
- Implement RLS policies to restrict write access to relevant owners and read/update access to admins.
- Add necessary `GRANT` statements for the `public` schema.

### Backend (Server Functions)
- **Refunds**: Add `getAdminRefunds` and `updateRefundStatus` in a new `src/lib/disputes.functions.ts`.
- **Disputes**: Add `getAdminDisputes` and `updateDisputeStatus` in `src/lib/disputes.functions.ts`.
- **Payouts**: Add a `triggerTestPayout` function in `src/lib/rider.functions.ts` to simulate/trigger Razorpay payout cycles for testing.

### Frontend (Admin UI)
- **Logistics Dashboard**:
    - Add "Refunds" and "Disputes" tabs to the `admin/logistics` route.
    - Implement `RefundsManager` and `DisputesManager` components for handling requests.
    - Add a "Trigger Test Payout" button in the Payout History section to allow manual testing of the payout flow.
- **Refund/Dispute Flow**:
    - Customers can request refunds (logic to be integrated into customer dashboard later, focusing on Admin side now).
    - Riders can dispute payments (logic to be integrated into rider dashboard later).
    - Admins can approve/reject/investigate these items with notes.

## Technical Details
- Use TanStack `createServerFn` for all backend logic.
- Ensure Supabase RLS and `GRANT` statements are correctly applied for all new tables.
- Standardize on `admin_activity_log` for auditing all administrative actions.
- Use `sonner` for real-time UI feedback.
