# Mobile quick-commerce redesign

## Header alignment and LCP follow-up
- [x] Shift the mobile logo left and expose the theme toggle without crowding account controls.
- [x] Prevent laptop navigation/search overlap; verified 320–1920px, both themes, mobile shop navigation and the laptop category menu.
- [x] Preload the CMS hero poster and two primary fonts; defer video until document load and idle time. Six safeguards pass with no broken preview images.
- [ ] Re-measure published PageSpeed after publishing these changes; current live sample: response 2.37s, LCP 2.95s. A 100 score is not established or guaranteed.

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

## Delivery pin accuracy
- [x] Align visible map coverage with address validation while legacy zones await map centres.
- [x] Make precise tap/drag pin placement reliable on phone and desktop.
- [x] Preserve the exact pin in the order snapshot and expose it in order details and rider navigation.
- [ ] Verify the saved-pin order flow end to end with an authenticated shopper.

## Admin delivery zone editor
- [x] Add visual map-based centre and radius editing.
- [x] Keep add, edit, pause, fee, ETA and PIN controls in one screen.
- [x] Add validation and confirmation before removing a zone.
- [x] Align editor access with delivery-zone database permissions.

## Delivery-zone controls expansion
- [x] Confirm the additional operational controls and their checkout behavior.
- [x] Extend the admin editor and backend validation without weakening coverage enforcement.
- [ ] Verify add, edit, pause, remove, map, and new controls on phone and desktop.

## Storefront performance and image reliability
- [x] Measure the production homepage and identify the largest PageSpeed bottlenecks.
- [x] Fix first-load image reliability, critical loading order, and avoidable media payloads.
- [x] Reduce initial JavaScript and defer non-critical storefront features.
- [x] Improve cache behavior where controlled by the app.
- [x] Re-test mobile and desktop rendering and core public shopping flows with no broken images, console errors, or sideways page movement.

## Homepage reply follow-up
- [x] Re-measure live and preview homepage replies.
- [x] Harden shared public caching and add cold-instance/freshness regression tests.
- [x] Verify homepage rendering and expose server reply timing for live diagnosis.
- [x] Request publication and measure a fresh live homepage visit: HTTP 200, TTFB 1.82s, FCP/LCP 3.11s, app preparation 934ms; no broken images or browser errors.

## Static homepage and real checkout
- [x] Reduce build-time homepage queries by skipping request-time version checks, shared writes and query telemetry; regression tests pass.
- [x] Verify static publishing prerequisites: supported plugin version, homepage-only allowlist and no public HTML collision.
- [x] Build and inspect the local homepage HTML, web manifest, and service worker (`.output/public/index.html`, `manifest.webmanifest`, and `sw.js` with `/` precached).
- [ ] Verify the production static-document publication manifest and delivered response after publishing.
- [ ] Confirm static delivery after publishing; the live check still reported app preparation, and no publication manifest is available. Regional warming cannot be verified from one location.
- [x] Pre-render only the public homepage and refresh public content after hydration.
- [x] Verify configuration, public storefront behavior and fresh-snapshot regression tests; restrict offline HTML to the public homepage.
- [x] Check existing Razorpay integration; cache and real gateway contract tests pass without live charges.
- [ ] Verify generated static HTML, published response times and regional delivery — requires a production publish and access to its output.
- [ ] Verify signed-in Razorpay checkout end to end — requires the user's selected shopper session and an approved sandbox payment setup; live charging is not tested.
