# VeggieDoor V2 — Production Rebuild Plan

This is a large, multi-phase rebuild. I'll ship it in ordered phases so you can review as we go instead of one giant unreviewable dump. Each phase ends in a working, deployable state.

## Phase 0 — Audit (no code changes)
I'll do a full sweep and post findings before touching code:
- Every route: does it exist, load, and do something real?
- Every button/link in Header, Hero, Footer, ProductCard, Cart, Checkout, Account, Admin.
- Auth bypass paths (esp. checkout as guest).
- Broken forms, missing validation, dead links, placeholder pages.
- Console/network errors on each key route.
- Mobile layout defects.

Deliverable: updated `.lovable/audit.md` with a P1/P2/P3 list.

## Phase 1 — Auth-gated checkout (CRITICAL)
- Force sign-in before `/checkout`. Unauthenticated users are redirected to `/auth?redirect=/checkout` and returned automatically after login.
- Registration form: Full Name, Email, Mobile, Password, Confirm Password with unique email/phone validation (client + DB constraint).
- Keep Google OAuth; add phone field to `profiles`; email verification message on signup.
- Forgot password + `/reset-password` route.
- Header/Hero CTAs reflect session (Sign in vs account menu — already partly done, harden it).

## Phase 2 — `/shop` catalogue + Hero CTAs
- New `/shop` route: full product grid pulled from DB (`products` table), with search, category filter chips, sort (price/name/rating), organic/stock filters, pagination or infinite scroll.
- Hero "Instant Delivery" → `/shop`. "Schedule Delivery" → `/shop?mode=scheduled` (checkout defaults to scheduled).
- Product cards: image, name, category, price, weight selector, organic badge, stock, rating, AI shortcut, add-to-cart, wishlist, quick-view modal.
- Migrate hardcoded `veggie-data.ts` reads to DB queries (with a one-time seed migration mirroring current catalogue so nothing disappears).

## Phase 3 — Cart + Checkout hardening
- `/cart`: keep dedicated page; add save-for-later, recommended products strip, AI nutrition summary (already exists — verify).
- `/checkout`: 5 steps (Address → Delivery → Payment → Review → Confirmation), Instant vs Scheduled with date + Morning/Afternoon/Evening/Night slots, delivery instructions, saved-address dropdown, Maps picker for new addresses. Auth-gated (from Phase 1).
- On success: write order to `orders` + `order_items`, generate order id, persist invoice snapshot, show premium confirmation screen with CTA to `/track/:id` and `/account`.

## Phase 4 — Dashboard + Live tracking
- `/account`: overview, profile edit (name/phone), My Orders list from DB (not localStorage), addresses, wishlist, notifications.
- Order card actions: Track, Reorder, Cancel (if `status in ('pending','confirmed')`), download invoice.
- `/track/$id`: dedicated route (already exists with `LiveTrackingMap` + realtime). Verify Zomato-style timeline, ETA, delivery-partner card, chat/call stubs, live status.

## Phase 5 — Admin CMS completeness
- `/admin` (role-gated — done). Verify CRUD for: Products, Categories, Orders, Customers, Coupons, Banners, Recipes, Blogs, Delivery slots, Delivery areas, Notifications broadcast.
- Missing pieces get built out; nothing hardcoded that admin should own.

## Phase 6 — Legal, footer, misc pages
- Verify + polish every page: About, Contact, Careers, FAQs, Privacy, Terms, Refund, Shipping, Cancellation, Cookie, Accessibility, Community Guidelines, Press, Investor Relations (new), Delivery Areas, Help, Blog, Recipes.
- Every footer link resolves to a real, styled page. No dead links.

## Phase 7 — Design polish + responsive + perf QA
- Global depth pass: glassmorphism cards, layered gradients, floating orbs (already scaffolded — extend), scroll animations, hover states, smooth page transitions.
- Full responsive sweep at 360 / 390 / 768 / 1024 / 1440 via Playwright screenshots; fix overflows, tap targets, clipped text.
- Perf: verify lazy loading, code-splitting, image sizes, no console errors.

## Phase 8 — Final QA checklist
Run through your final checklist item-by-item, with Playwright evidence where possible, and post a pass/fail report.

---

## Technical notes
- Stack stays TanStack Start + Supabase (Lovable Cloud). No framework changes.
- Payments stay simulated for now (Razorpay/Stripe requires enabling built-in payments — I'll ask before wiring real money).
- OTP SMS login isn't natively supported on Lovable Cloud; email/password + Google + email OTP magic links are. I'll use those unless you want to add a Twilio connector.
- Catalogue migration: I'll seed the DB from the current `veggie-data.ts` so the site never shows an empty shop mid-migration.

## What I need from you before I start
1. **Green-light the plan** (or tell me to reorder / drop phases).
2. **Payments**: keep simulated for now, or enable Lovable's built-in Stripe/Paddle so checkout takes real money?
3. **Phone OTP**: skip (email + Google only) or add Twilio later?

Once you confirm, I'll start with Phase 0 (audit) and post findings before writing code.
