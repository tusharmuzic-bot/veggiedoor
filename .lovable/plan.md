# Plan: Header & Animation Fixes

Complete sticky header functionality across the entire site and add tactile animations for product interactions.

## User Review Required

> [!IMPORTANT]
> I have identified that the header in `src/components/veggie/Header.tsx` already uses `sticky top-0`. However, parent layout containers (like `PageShell`) and certain route-level paddings were interfering with its visibility or creating large gaps. I will normalize these layout wrappers.

## Proposed Changes

### 1. Header Sticky Persistence
- Ensure `src/components/veggie/Header.tsx` remains in view during scroll by using `sticky top-0` correctly.
- Update `src/components/veggie/PageShell.tsx` and storefront routes (`/shop`, `/category/$slug`, `/track/$id`, `/account/orders/$id`) to remove excessive top padding that assumes a fixed header.
- Verify `html` and `body` in `src/routes/__root.tsx` don't have `overflow-x-hidden` on parents that might break `sticky`.

### 2. Impressive Basket Animations
- **Landing Animation:** Update `src/components/veggie/FlyToCart.tsx` to add a more pronounced "bounce and rotate" when a product enters the cart.
- **Button Feedback:** Add `active:scale-90` (or `active:scale-95`) and subtle hover scaling to all "Add to basket" buttons in `src/components/veggie/ProductCard.tsx` and `src/routes/product.$slug.tsx`.
- **Header Badge:** Update the basket icon in `src/components/veggie/Header.tsx` to rotate and the count badge to scale when an item is added.

### 3. Verification & Cleanup
- Remove the leftover `USER_REQUEST` text from the top of `src/routes/index.tsx`.
- Run E2E Playwright tests to confirm the header follows the viewport on all major storefront pages.

## Technical Details

- **Sticky Fix:** Sticky elements fail if any ancestor has `overflow: hidden` (or similar). I will check the layout chain from `__root.tsx` down to the page components.
- **Animation Framework:** Using standard Tailwind `transition` and `active:` classes for low-latency button feedback, and the Web Animations API (in `FlyToCart.tsx`) for the specific "landing" pulse.
- **TanStack Router:** Using `target="_blank"` for order detail links in the dashboards as previously established, ensuring they open in new tabs without breaking SPA navigation.
