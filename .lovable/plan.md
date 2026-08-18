# Rider Payout Provider Integration

Connect real payout providers (Razorpay/Paytm) to the VeggieDoor rider ecosystem.

## User Review Required

> [!IMPORTANT]
> Real payouts require valid credentials for Razorpay Payouts or Paytm. This implementation will use placeholders/mocking until environment secrets are added.

## Proposed Changes

### Database & Schema
- Add `rider_payout_providers` table to manage gateway configurations.
- Update `rider_withdrawals` with indexing for faster webhook lookups.
- Fix RLS permissions for service role updates during webhooks.

### Admin Dashboard
- Create Payout Provider configuration UI in Admin Logistics.
- Implement "Retry Payout" functionality for failed withdrawals.
- Add real-time status tracking via webhooks.

### Server Logic
- Create `src/routes/api/public/rider-payout-webhook.ts` for status updates.
- Enhance `src/lib/rider.functions.ts` with retry logic and real provider branching.
- Update `src/lib/payment-credentials.server.ts` to handle payout-specific secrets.

### Verification Plan
- Place a test order as a rider.
- Mark delivered and request withdrawal.
- Use a mock webhook payload to trigger status updates.
- Verify retry logic on simulated failures.

## Technical Details
- Using `crypto.timingSafeEqual` for webhook signature verification.
- Transaction-safe wallet updates via PostgreSQL triggers.
- RBAC protection for all admin payout operations.
