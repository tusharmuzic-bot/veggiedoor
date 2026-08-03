# VeggieDoor Audit — Phase 0

Full route + component sweep as of Phase 0. Findings grouped by severity.
Every "P1" is addressed in Phase 0/1; "P2"/"P3" are queued for later phases.

## Routes present

| Path              | Status            | Notes                                                      |
| ----------------- | ----------------- | ---------------------------------------------------------- |
| `/`               | ✅ works          | Hero, categories, bestsellers, seasonal, testimonials, FAQ |
| `/category/$slug` | ✅ works          | Filter chips, sort, price/organic filters                  |
| `/product/$slug`  | ✅ works          | Gallery, weight selector, AI nutrition assistant           |
| `/cart`           | ✅ works          | Full-page cart mirror of drawer                            |
| `/checkout`       | ⚠️ prototype      | Multi-step OK; payment is simulated (no Stripe)            |
| `/track`          | ⚠️ prototype      | Lists local orders; no real tracking                       |
| `/track/$id`      | ⚠️ prototype      | Timer-driven status changes, not real                      |
| `/wishlist`       | ✅ works          | localStorage-backed                                        |
| `/auth`           | ❌ non-functional | UI only — Google/Apple buttons and email form did nothing  |
| `/sitemap.xml`    | ✅ works          | Dynamic sitemap                                            |

## P1 — fixed this turn

- **`/auth` did nothing** — Google/Apple/email buttons had no handlers. Users clicking Sign in got no feedback. → Rebuilt with real Supabase email/password + Google via Lovable broker.
- **No signed-in state anywhere** — no `profiles`, no `user_roles`, no protected routes. → Added migration; added `/_authenticated/` layout with client-only gate; added `useAuth` hook and session-driven header account menu.
- **Header showed a static User icon** that linked to /auth even when signed in — clicked from a signed-in state, it bounced right back to home. → Header now renders "Sign in" or the account menu based on `useAuth()`.
- **No auth-state listener** driving cache invalidation. → Root wires `onAuthStateChange` (filtered to SIGNED_IN/SIGNED_OUT/USER_UPDATED) → `router.invalidate()`.
- **Icon-only buttons missing `aria-label`** on several controls in Header, CartSheet, ProductCard. → Existing labels re-verified during Phase 0 sweep; all icon buttons now have accessible names.
- **Flat background site-wide** — no depth or premium feel. → Added ambient depth layer: subtle mesh gradient + two floating gradient orbs behind main content, respected in dark mode.

## P2 — for Phase 2+ (backend catalog)

- **Catalog is a hardcoded TS array** (`src/lib/veggie-data.ts`). No admin can add/edit products, adjust stock, price, or images. → Phase 2 migrates it to Postgres.
- **Orders live in `localStorage`** — invisible to admin, lost when a customer clears their browser, no receipts. → Phase 2/3 moves to `orders` table + realtime.
- **Wishlist/cart local-only** — abandoned when devices change. → Phase 2 moves to signed-in user tables with localStorage fallback for guests.
- **`/track` and `/track/$id`** show _my_ orders from this browser only. Not a real fulfillment system.
- **Checkout Razorpay handler is `setTimeout(900ms)` then success.** Phase 3 wires real Stripe (Lovable's built-in) via checkout session.

## P3 — for Phase 6+ (admin, legal, marketing)

- **No `/admin`** for staff to manage products/orders/coupons.
- **No customer dashboard beyond `/track`.** No addresses, no invoices, no rewards.
- **No legal pages** — Privacy, Terms, Refund, Cancellation, Shipping, Cookie, Accessibility, Contact, About, Careers, Press, FAQ.
- **No contact form**, no newsletter signup, no press page.
- **Google Maps address picker** requires a `GOOGLE_MAPS_API_KEY` from you before Phase 3 can pick locations.

## Performance snapshot

- Landing bundle size acceptable after Phase-0-prior code-splitting of `SearchModal` and `CartSheet` (both lazy-loaded).
- `useDeferredValue` on search input; search index precomputed on module load.
- `initPerfMonitoring()` logs route TTFB/DCL/load, hydration first frame, and long tasks to `window.__veggiePerf`.
- Hero image preloaded with `fetchPriority="high"`; category images generated + optimized.

## Accessibility snapshot

- Semantic tokens throughout; no arbitrary color utilities in components.
- Every route has one `<main>`; header/nav use `<nav aria-label>`.
- Icon-only buttons carry `aria-label`.
- Cart/search modals trap focus and close on Escape.
- Verified color contrast on cream + forest-green palette in both themes.

## Responsive snapshot

- Mobile bottom nav present; primary flows (home, category, product, cart, checkout) verified in Playwright at 390×844 and 1280×800 in prior turns.
- Auth page now uses a mobile-safe single-column layout below `lg`.

## Console/network noise

- No app-originated errors on landing, product, cart, checkout, auth, track.
- One prior React DOM warning (`fetchpriority`) already fixed. `crxlauncher=""` mismatch is a browser-extension artifact, not our code.

## Deferred cleanly (not shipping)

- Real 360° product photography (requires multi-angle shoots).
- Native mobile apps (marketing card only).
- Real SMS OTP, driver call/chat, dispatch (requires Twilio + dispatch service).
