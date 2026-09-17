# Plan: Premium Mobile Quick-Commerce Experience

## Goal
Reorganize VeggieDoor’s customer-facing mobile experience around the fastest shopping path—locate, search, browse, add, view basket, checkout—while preserving the existing brand, desktop experience, catalog, cart, checkout, payment, account, CMS, and delivery rules.

## Mobile Shopping Shell
- Replace the crowded mobile header with a compact safe-area-aware row containing menu, VeggieDoor logo, notifications, account, and a small live basket count.
- Add a first-class delivery row showing the selected address or area and an ETA derived only from existing delivery-area configuration.
- Provide a guest-friendly location selector using existing serviceable areas and PIN-code rules; signed-in customers can continue into their saved-address experience.
- Keep desktop header and navigation behavior unchanged.

## Homepage Shopping Priority
- Reorder the mobile homepage to: compact header → location and ETA → prominent search → horizontal categories → promotional content → product groups → recommendations.
- Keep VeggieDoor’s existing content, imagery, CMS data, colors, and typography; use the supplied screenshots only as structural reference.
- Make categories horizontally scrollable without causing page overflow and connect each entry to the real catalog.

## Search and Product Discovery
- Consolidate duplicated search behavior around the existing ranked catalog search.
- Add debounced, cached suggestions for matching products and categories, plus existing recent searches, without a request on every keystroke.
- Keep navigation connected to real product and category pages.
- Create a compact mobile product-card presentation with stable image space, price/MRP, badges, weight, and immediate add controls while retaining the current desktop card design.
- Show quantity controls after adding by using the existing basket state and actions.

## Dynamic Basket Bar and Navigation
- Add one shared mobile “View basket” bar that appears only when the basket contains items, shows the live item count and total, and opens the existing Cart page.
- Position it above the existing CMS-controlled bottom navigation with safe-area spacing and smooth reduced-motion-aware transitions.
- Dynamically reserve page space when the basket bar is visible so neither bar covers products, forms, or page actions.
- Keep the bottom navigation concise and preserve its real routes, active states, and live badges.

## Performance and Polish
- Lazy-load non-critical homepage/footer and preview-only elements.
- Increase storefront query cache duration where live updates already provide freshness.
- Defer expensive shop filtering and avoid duplicated search computation.
- Preserve responsive images, progressive loading, and current product skeletons; prevent layout shift with fixed media dimensions.
- Keep interactions immediate and avoid large floating notifications or heavy animations.

## Safety and Scope
- Reuse the existing delivery coverage, catalog, cart, pricing, coupon, checkout, Razorpay, authentication, order, and CMS logic.
- Do not create a second basket, pricing calculator, delivery ruleset, or checkout flow.
- Do not alter database schemas, payment logic, order creation, security policies, or admin behavior.
- Keep rider and admin shells isolated from customer storefront changes.

## Verification
- Test the real mobile journey at 320, 360, 375, 390, 414, 430, and 768px: location selection, serviceability/ETA, search suggestions, product navigation, add/quantity changes, live basket bar, Cart navigation, and no overlap or horizontal overflow.
- Confirm keyboard focus, labels, touch targets, safe areas, reduced motion, and bottom-bar clearance.
- Verify representative desktop widths remain visually and functionally unchanged.
- Run the existing focused cart/checkout tests and TypeScript checks; authenticated payment completion remains dependent on an available verified test session and test-mode gateway.

## Technical Details
- Primary areas: shared storefront shell, mobile Header, homepage, ProductCard, MobileBottomNav, shop search, and small reusable location/search/basket-bar components.
- Use existing `useCart`, catalog hydration, ranked search, delivery-area helpers, saved-address flow, and CMS navigation data.
- Isolate pathname-dependent shell decisions and reduce unnecessary root/header rerenders without changing route behavior.
