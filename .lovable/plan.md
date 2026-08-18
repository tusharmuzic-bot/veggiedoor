# Production Rider Payout and Checkout Integration

Wire the withdrawal process and checkout to real payment gateways (Razorpay).

## User Review Required

> [!IMPORTANT]
> This implementation requires valid Razorpay credentials (Key ID, Key Secret, Webhook Secret) and a RazorpayX Account Number configured in the Admin → Payment config.

## Proposed Changes

### Rider Payout System
- **Real-time Payouts**: Replaced mock payout logic with `initiateRiderPayout` in `src/lib/rider-payout.server.ts`.
- **Rider Bank Integration**: Fetches verified bank details from `rider_bank_details` to populate Razorpay Payout calls.
- **Workflow Persistence**: Updates `rider_withdrawals` with `external_payout_id` and tracks gateway status.
- **Webhook Updates**: Leverages `/api/public/rider-payout-webhook` to handle `payout.processed` and `payout.failed` events from Razorpay.

### Checkout Payment Integration
- **Server-side Verification**: Ensures `confirmOrderPayment` in `src/lib/order-confirm.functions.ts` captures real payments via Razorpay before confirming orders.
- **Idempotency**: Uses `payment_intents` and `payment_captures` to prevent double-charging and handle race conditions.
- **Audit Logging**: Every payment step is recorded in `payment_events` for transparency.

### Security & Compliance
- **RBAC Enforcement**: Admin actions are guarded by `assertAdminRequest`.
- **Encryption**: Uses `account_number_encrypted` for secure data handling.

## Technical Details

- **src/lib/rider-payout.server.ts**: New module for RazorpayX Payouts (Contact → Fund Account → Payout).
- **src/lib/rider.functions.ts**: Updated `updateWithdrawalStatusAdmin` to call the real payout flow.
- **src/lib/order-confirm.functions.ts**: Verified it correctly uses `captureRazorpayPayment` and `verifyRazorpaySignature`.
- **Database**: RLS and GRANTs are already in place for the required tables (`rider_bank_details`, `rider_withdrawals`, `orders`, `payment_events`).

## Verification Plan

### Automated Tests
- **Playwright Smoke Test**:
  1. Sign up a test rider.
  2. Add bank details in rider profile.
  3. Place a test order as customer.
  4. Assign order to rider in Admin Logistics.
  5. Mark delivered in Rider Dashboard.
  6. Request withdrawal in Rider Dashboard.
  7. Approve and process payout in Admin Logistics.
  8. Confirm status updates and "Live Tracking" removal.

### Manual Verification
- Check "Admin → Payment config" for Razorpay Payouts settings.
- Verify Razorpay Dashboard for created contacts and payouts during testing.
