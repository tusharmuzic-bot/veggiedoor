# Remove customer-facing floating toasts

## Scope
- Remove the global toast renderer from the shared storefront shell so no toast container, overlay, spacing, or click target exists on customer pages.
- Mount toast rendering only inside the isolated admin shell, preserving admin operational feedback without exposing it to customers.
- Remove customer action toast calls for cart, checkout, wishlist, profile, address, payment, communication, notification, and account/security flows.
- Preserve failures through existing inline validation/error states and add compact inline status messages only where a form currently relies exclusively on a toast.

## Verification
- Add a regression check that customer routes do not mount a Sonner toaster or create toast items after representative cart actions.
- Verify desktop and mobile cart/product interactions still update state while no floating toast appears.
- Run focused tests and the TypeScript check managed by the project harness.

## Technical notes
- Admin routes remain isolated under the existing `/admin` layout and retain their own toast renderer.
- No CSS hiding or replacement floating notification system will be introduced.
