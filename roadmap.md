# Mobile quick-commerce redesign

- [x] Build compact mobile shopping header with delivery location and real ETA.
- [x] Add reusable mobile search and horizontal category discovery.
- [x] Add compact product cards with live quantity controls.
- [x] Add dynamic View basket bar above mobile navigation with safe spacing.
- [x] Apply low-risk storefront performance improvements.
- [x] Cache catalogue search results so typing does not re-scan the catalogue.
- [x] Re-verify 320–768px layouts for home, shop, product detail and basket (no sideways scroll).
- [x] Verify 320–768px mobile layouts and representative desktop behavior.
- [x] Run typecheck.
- [x] Live checkout total comparison — mobile COD order VD-55819F4C placed; totals match.

## Mobile Safari stability
- [x] Remove the fixed full-page gradient repaint on touch devices.
- [x] Drop live blur surfaces, decorative glows and the ambient layer on touch/small screens.
- [x] Pause the hero video when it scrolls away or the tab is hidden.
- [x] Slow the splash progress timer.
- [x] Verify scroll + repeated zoom at 390px on home, shop, product and basket; desktop look unchanged.

- [x] Delivery location picker + coverage map, guest/account saved places, admin radii, and checkout coverage checks.

## Credit usage reduction
- [x] Confirm normal browsing never starts AI requests.
- [x] Remove unconditional focus refreshes and duplicate announcement reads.
- [x] Remove preview polling and reuse cached role checks.
- [x] Verify type safety, focused tests, and preview health.
