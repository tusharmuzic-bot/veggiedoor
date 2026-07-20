# VeggieDoor — Production Rebuild Plan

Your existing app is a polished frontend prototype: cart, wishlist, checkout, tracking, search, and AI nutrition all work — but state lives in `localStorage`, there's no real auth, no payments, no admin, no live tracking, no legal pages, and no backend catalog. Delivering everything you listed as one shipment isn't realistic; I'll ship it in tight phases you can review after each.

Before I start: a few decisions I need from you (see questions after this plan).

## Phase 0 — Audit & foundation (this turn)

- Full route-by-route audit: broken links, empty pages, unfinished flows, a11y, responsive, console errors. Written report in `.lovable/audit.md`.
- Add ambient depth layer used site-wide: floating gradient orbs, subtle mesh gradient, frosted card tokens. Keep it tasteful, not busy.
- Move catalog + orders + wishlist + addresses off `localStorage` into Lovable Cloud (Supabase) so admin, tracking, and dashboard are possible.

## Phase 1 — Auth + real accounts

- Email/password + Google sign-in (Google is default per Lovable Cloud).
- Profiles table, `user_roles` (customer / admin) with security-definer `has_role`.
- Protected `/account/*` under `_authenticated/` gate.
- Redirect-back after sign-in.

## Phase 2 — Catalog + shopping flow on the backend

- Tables: `products`, `categories`, `carts`, `cart_items`, `wishlists`, `addresses`, `orders`, `order_items`, `coupons`, `reviews`.
- Migrate the current 24 products into `products` (seed migration).
- Cart & wishlist read/write via Supabase (still snappy via TanStack Query optimistic updates).
- Homepage story sections wired to real data.

## Phase 3 — Checkout, payments, order lifecycle

- Multi-step checkout keeps current shape; adds saved addresses, coupons, delivery instructions.
- **Payments**: Lovable's built-in Stripe payments (test mode first). One-time payment per order; COD toggle.
- Order confirmation writes a real order row; email receipt via Resend (if you add a domain later).
- Google Maps address picker — needs a `GOOGLE_MAPS_API_KEY` from you.

## Phase 4 — Live order tracking + notifications

- Zomato-style tracker: animated timeline + map. Map uses same Google Maps key.
- Realtime status updates via Supabase Realtime on `orders.status`.
- Browser push notifications (Web Push) opt-in.
- Delivery-partner profile card (mock partner data — real dispatch is out of scope).

## Phase 5 — Customer dashboard

- `/account`: orders, scheduled orders, wishlist, recently viewed, addresses, invoices (PDF-on-demand), rewards, coupons, AI conversations, notifications, settings, delete account, sign out.

## Phase 6 — Admin CMS

- `/admin` gated by `admin` role.
- CRUD for products, categories, inventory, coupons, banners, recipes, blogs.
- Orders queue with status transitions, customers list, basic analytics (orders/day, revenue, top products), SEO fields per product, homepage banner editor.
- Roles & permissions UI.

## Phase 7 — AI upgrades

- Keep product-page nutrition assistant.
- Add global assistant (bottom-right) using `openai/gpt-5.5` via Lovable AI Gateway, with tools: `search_products`, `analyze_cart`, `suggest_recipe`, `nutrition_lookup`.
- Persist conversations under the signed-in user.

## Phase 8 — Legal, marketing, polish

- Pages: Privacy, Terms, Refund, Cancellation, Shipping, Cookie, Accessibility, Contact, About, Careers, Press, FAQ. App-owned content — I'll draft placeholders you must review before publishing.
- Contact form → stores in `contact_messages`, emails admin.
- Newsletter signup (double opt-in — needs Resend).
- Final a11y pass (WCAG AA), Lighthouse pass, SEO metadata per route, sitemap already exists.

## What I will NOT do

- **Native mobile app** — you have a "Download App" section; I'll build it as a coming-soon marketing card, not a real iOS/Android build.
- **Real delivery-partner dispatch, SMS OTP, call/chat with driver** — these need third-party services (Twilio, dispatch software). I'll build the UI and mock the data; real integration is a separate project.
- **True 360° product photography** — needs multi-angle photos per product. I'll add a smooth hover-tilt "pseudo-3D" that reads as premium; a real 360° spinner would be dishonest with single images.
- **Three.js floating 3D vegetables** everywhere — heavy, brittle on mobile, and ages badly. I'll use CSS/SVG depth + one tasteful 3D hero moment. If you want more, tell me and I'll add per-section.

## Technical notes (skip if non-technical)

- Stack stays TanStack Start + Supabase (Lovable Cloud) + Tailwind v4. No framework change.
- All writes via `createServerFn` with `requireSupabaseAuth`; RLS on every table; `user_roles` pattern for admin.
- Payments via built-in Stripe integration (not BYOK).
- Real-time via Supabase Realtime on the `orders` table.
- Existing E2E tests extended per phase.
- Every phase ends with a working, deployable state — you can stop at any phase and still have a shippable site.

## Rough sequencing

Phase 0 + 1 together in the first build turn. Then one phase per turn, with a review checkpoint between each. Total ~7–8 turns of substantial work.
