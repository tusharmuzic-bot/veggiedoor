# Plan - End-to-End Verification & Real Shop Content

Establish a fully functional, verified E2E flow for the VeggieDoor platform, including real shop content and integrated payment/order lifecycles.

## User Review Required

> [!IMPORTANT]
> The plan uses `supabaseAdmin` for seeding and test user creation, which bypasses RLS. Ensure this matches your testing policy.

- **Payment Gateway**: The system is wired for Razorpay. Testing real payments requires valid credentials in Admin → Payouts.
- **Rider Signups**: Manual rider registration via Admin bypasses the QR-code-only restriction for delivery partners.

## Proposed Changes

### Database & Content
- Seed `categories` and `products` with real metadata (Unsplash images, descriptions, pricing modes).
- Ensure `pricing_mode` is set correctly for all seeded products.

### Admin Tools
- **Customer Management**: Add "Create Test Customer" to `src/routes/admin.customers.tsx` to facilitate E2E testing.
- **Logistics**: Add "Register New Rider" to `src/routes/admin.logistics.tsx` for admin-driven fleet expansion.

### Checkout & Payments
- Verify `confirmOrderPayment` correctly settles Razorpay transactions server-side.
- Ensure the receipt printer animation in `CheckoutStatusAnimation.tsx` receives live data from the confirmed order.

### Verification (E2E)
- Run a multi-step Playwright script to verify:
    1. Product exists in shop.
    2. Test customer creation.
    3. Order placement (mocking/verifying gateway calls).
    4. Admin order visibility.
    5. Rider assignment and delivery.

## Technical Details

- **Supabase**: Uses migrations for idempotent seeding.
- **TanStack Start**: All new actions implemented as `createServerFn` with RBAC guards.
- **Playwright**: Scripts stored in `/tmp/browser/order-flow/` for verification.

## Deployment Tasks
- Apply SQL migration for shop content.
- Update Admin UI components.
- Run final E2E smoke tests.
