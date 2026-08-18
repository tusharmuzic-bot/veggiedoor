# Plan - Complete Order Flow & Admin Management

Implement test account creation, rider admin registration, and verify production payment capture.

## User Review Required

> [!IMPORTANT]
> - I have already implemented the **Add Test Customer** and **Register Rider** UI in the Admin CMS to unblock your testing.
> - I am now focusing on the **Payment Gateway Connection** and **Shop Seeding**.

- **Payment Gateway**: Razorpay is set to `live: true` in `src/lib/payment-providers.ts`. I will verify that `confirmOrderPayment` correctly reconciles with the Razorpay API.
- **Shop Content**: I will seed the database with real vegetable categories and products using Unsplash images to replace empty placeholders.

## Technical Details

### 1. Database Seeding
- Insert categories: `Leafy Greens`, `Root Vegetables`, `Exotic`, `Fruits`.
- Insert products: `Organic Spinach`, `Farm Fresh Carrots`, `Hass Avocado`, `Jammu Apples`.
- Use high-quality Unsplash URLs for `image_url`.

### 2. Payment Integration Verification
- Audit `src/lib/order-confirm.functions.ts` to ensure signature verification and payment capture are robust against race conditions.
- Ensure `payment_status` updates to `paid` only after the server verifies the transaction with the Razorpay secret.

### 3. Rider Management Enhancements
- Update `src/routes/admin.logistics.tsx` to ensure the manual rider signup bypasses the QR code restriction while maintaining RLS integrity.
- Verify that assigned orders show up correctly in the new rider's dashboard.

### 4. End-to-End Walkthrough (E2E)
- Create test customer.
- Place order with "Razorpay" (simulated or test mode).
- Verify order appears in Admin Orders.
- Assign to Rider.
- Mark as Delivered via Rider Dashboard.
- Verify payout appears in Admin Earnings.
