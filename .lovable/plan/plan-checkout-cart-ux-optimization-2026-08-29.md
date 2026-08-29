# Plan: Checkout & Cart UX Optimization

## Goal
Make order review and payment the fastest path on every screen size, while preserving the existing cart, coupon, delivery, order, retry, and Razorpay behavior.

## Cart
- Restructure the cart so mobile order is: items → coupon and full order summary → checkout action → saved items/rewards → recommendations last.
- Keep the desktop two-column layout with cart items on the left and a sticky summary/checkout panel on the right; render recommendations as a full-width final section below both columns.
- Expand the summary labels to include item quantity, product savings, coupon code/discount, delivery, taxes, platform fee, total savings, and prominent payable total.
- Tighten item rows for 320px screens: wrapping product names, stable price/quantity rows, 44px controls, and no horizontal overflow.
- Add a mobile sticky total + “Continue to checkout” action that respects safe areas and reserves enough page space; hide the in-card CTA on mobile so there is only one primary action.
- Defer recommendation rendering until after essential cart content has mounted, while retaining the existing recommendation products and add-to-cart behavior.

## Checkout
- Preserve the current Address → Delivery → Payment → Review wizard and real submit handler, but make the order summary visible before secondary content on mobile and sticky on desktop.
- Add editable coupon controls to checkout using the existing shared coupon store and totals calculation.
- Make the summary explicit: item count, subtotal, coupon and discount, delivery, taxes, platform fee, total savings, and final payable amount.
- Add one context-aware mobile sticky bar showing the live total and the current action: Continue, Pay Now, Place Order, Retry payment, or processing state. It will call the same existing handlers as the in-page controls and will be hidden during completion and while the mobile keyboard is open.
- Keep only one primary action visible per viewport: desktop uses the summary/action area; mobile uses the sticky bar. Back remains available in the step content.
- Preserve submit locking, reusable draft orders, server-authoritative price/coupon validation, Razorpay order creation, signature verification, payment polling, cart retention on failure, and retry behavior.
- Surface existing flow stages and classified errors near the primary action with accessible live announcements and clear recovery text.

## Responsive & Accessibility
- Use mobile-first grid sizing, `min-w-0`, wrapping labels, stable price columns, full-width touch controls, and safe-area padding.
- Ensure sticky controls do not overlap the site bottom navigation or focused form fields.
- Keep semantic labels, visible focus states, keyboard operation, live processing feedback, and disabled duplicate-submit states.

## Verification
- Add focused browser tests for content order, live totals/coupons, recommendation placement, a single primary action, keyboard/focus behavior, and horizontal overflow.
- Test widths 320, 375, 390, 414, 768, 1024, 1280, and 1440px.
- Re-run the existing Razorpay success/tampered-signature tests to confirm real payment wiring, retry safety, and no duplicate charge/order regression.
- Verify the current `src/lib/utils.ts` remains type-correct; no change is needed unless a fresh compiler diagnostic identifies another source.

## Technical Details
- Primary files: `src/routes/cart.tsx` and `src/routes/_authenticated/checkout.tsx`.
- Reuse `useCart`, `useCoupon`, `computeTotals`, `computeOrderTotals`, `createRazorpayOrder`, and `confirmOrderPayment`; do not create parallel checkout state or hardcoded totals.
- Add only narrowly scoped test coverage and any small shared mobile-sticky helper needed to avoid duplicating action logic.
