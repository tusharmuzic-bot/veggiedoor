# Plan: Real Rider Payout Functionality

Implement a production-ready rider earnings and payout system with real backend logic, bank details verification, wallet management, and admin oversight.

## User Review Required

> [!IMPORTANT]
> This implementation replaces the mock payout logic with a real-money architecture. While we use a mock provider for demonstration, the system is designed to be production-ready with proper transaction safety and audit trails.

- **Payout Gateway**: We will scaffold a production-ready payout architecture. Do you have a specific provider in mind (e.g., Razorpay Payouts, Stripe Connect)? I will implement a "MockPayoutGateway" driver that can be easily swapped for a real API key.
- **Minimum Withdrawal**: I'll set a default minimum withdrawal amount of ₹100. Let me know if you prefer a different limit.
- **Onboarding Photos**: The existing system allows photo capture. I will integrate bank details as a mandatory step for "Verified" status.

## Proposed Changes

### Database Schema
- Create `public.rider_bank_details` table to store masked account info and encrypted/secure payment provider recipient IDs.
- Enhance `public.rider_wallets` with `total_withdrawn` and `pending_earnings` fields.
- Update `public.rider_withdrawals` to include status tracking (PENDING, APPROVED, PROCESSING, PAID, FAILED) and external provider references.
- Create `public.admin_financial_audit` (or leverage existing `admin_activity_log`) for strict tracking of all money movements.

### Backend Functionality (`src/lib/rider.functions.ts`)
- **Bank Detail Management**: Securely store and validate bank details.
- **Wallet Engine**: Implement transaction-safe balance updates using database functions (PostgreSQL `UPDATE ... SET balance = balance - amount`).
- **Payout Workflow**: 
    1. Rider requests withdrawal (validated against balance + verification status).
    2. Admin approved withdrawal triggers a server-side "Payout Initiation".
    3. Simulation of provider response with real-style reference IDs.
- **Automatic Status Sync**: Use database triggers to update `rider_wallets` when a withdrawal hits `PAID` or `FAILED` (reverting balance on failure).

### Rider Dashboard (`src/routes/rider.dashboard.tsx` & `rider.profile.tsx`)
- **Bank Details Form**: Securely collect account holder, bank name, account number (masked after save), and IFSC.
- **Enhanced Wallet UI**: Show Available vs. Pending vs. Total earnings.
- **Real Withdrawal History**: Detailed list with provider reference IDs and specific failure reasons.

### Admin Logistics (`src/routes/admin.logistics.tsx`)
- **Withdrawal Management Tab**: Dedicated panel for pending requests with a "Process Payout" action.
- **Audit Logs**: Visibility into who approved which payout and when.
- **Rider Verification**: Ability to mark bank details as "Verified" (or automate via provider).

### Notifications & Cleanup
- Email/In-app alerts for all withdrawal status transitions.
- Automatically end Live Tracking sessions upon order delivery.

## Technical Details
- **Transaction Safety**: All wallet updates will happen within SQL transactions to prevent double-spending or race conditions.
- **Security**: Use RLS to ensure riders can only see their own financial data and admins have scoped access.
- **Idempotency**: Payout initiations will use a unique `withdrawal_id` as an idempotency key to prevent duplicate transfers.
- **Environment Isolation**: The payout driver will check `process.env.NODE_ENV` to prevent real money movement in development.
