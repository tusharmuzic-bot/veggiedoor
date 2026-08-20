# Enhancement Plan: Order and Customer Detail Overhaul

Improve the "Quick View" pop-up for orders to show full details (payments, coupons, history) and implement a similar Quick View for customers in the admin panel.

## User Review Required

> [!IMPORTANT]
> - I will be standardizing the "Quick View" to be the source of truth for order details in most dashboard contexts.
> - The "Access Log" entries in the status timeline will be filtered out as requested to keep the view clean.

## Proposed Changes

### 1. Order Quick View Enhancement
- **File:** `src/components/veggie/OrderQuickView.tsx`
- **Updates:**
    - Integrate `PaymentDetailsCard` and `PaymentTimeline` components.
    - Add fields for `Subtotal`, `Delivery Fee`, `Platform Fee`, `Taxes`, `Discount`, and `Coupon Code`.
    - Filter `events` to hide "access_log" entries from the UI.
    - Ensure the layout matches the high-fidelity design of the full detail page.

### 2. Customer Quick View Implementation
- **New File:** `src/components/admin/CustomerQuickView.tsx`
- **Features:**
    - Show full customer profile (name, email, phone, joined date, last activity).
    - Display lifetime statistics (total spent, order count, average order).
    - List complete order history with clickable deep links.
    - Show default address information.
- **Integration:** 
    - Update `src/routes/admin.customers.tsx` to trigger this pop-up when a row is clicked (instead of navigation).
    - Update `src/components/veggie/OrderQuickView.tsx` (Admin view) to allow clicking the customer name to open their quick view.

### 3. Navigation & URL Sync
- **Updates:** 
    - Sync `customerId` to URL search params in admin customers page for deep linking.
    - Ensure both pop-ups support browser back/forward buttons.

## Technical Details
- Using TanStack Query for data fetching and caching.
- URL search params (`orderId`, `customerId`) used as the state source for pop-up visibility.
- RLS triggers already handle security; frontend will just ensure data is fetched and displayed correctly.
- Component reuse for `PaymentDetailsCard` to ensure consistency between customer and admin views.
