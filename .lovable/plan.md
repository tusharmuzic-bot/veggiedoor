# VeggieDoor — Full Rebuild Plan

Your brief is essentially a full production app (30+ screens, admin CMS, live tracking, payments, AI, auth, legal, dashboards). Doing it all in one turn = broken buttons and placeholder pages — exactly what you said not to build. Instead, I'll rebuild it properly in 6 phases. Each phase ships something real and fully working before moving on.

**Stack correction:** Your project is on **TanStack Start + React + TypeScript + Tailwind + Framer Motion + Lovable Cloud (Supabase)**, not Next.js. I'll keep this stack — swapping would throw away everything and take days. Everything you asked for is achievable on it.

---

## Phase 1 — Foundation & New Visual Identity (start here)
Wipe the current design. Build the new design system + homepage + navigation shell.

- New design tokens: premium white surfaces, soft sage/forest accents, warm earth neutrals, glassmorphism layers, elevated shadow scale, organic radii
- Typography lockup (display + UI), spacing scale, motion tokens
- Sticky glass navbar (scroll-aware), mobile bottom nav, dark mode toggle
- Homepage storytelling flow: Hero (parallax + floating 3D produce) → Trust → Categories → Why → How it works → Featured → Benefits → AI Nutrition → Reviews → App CTA → FAQ → Footer
- Reusable primitives: Button, Card, Chip, Sheet, Dialog, Skeleton, Toast

## Phase 2 — Catalog, Product Detail, Cart & Wishlist
- Redesigned product card (hover, quick-add, wishlist, quick preview, badges)
- Product detail page (Apple-style gallery, nutrition viz, storage, recipes, related, FBT, delivery estimate, schedule CTA)
- Category & search results with filters/sort
- Persistent cart (side sheet) + wishlist, stored in Supabase for logged-in users, localStorage for guests

## Phase 3 — Auth, Checkout, Scheduling
- Supabase auth: email/OTP, Google, session management, protected routes
- Address book, payment methods
- Multi-step checkout (Address → Delivery type → Payment → Review → Confirmation)
- Scheduled delivery: date + slot picker (morning/afternoon/evening/custom), recurring options, edit/cancel before cutoff
- Payment: Stripe (Razorpay needs your India account — I'll wire Stripe now, Razorpay when you provide keys)

## Phase 4 — Orders, Live Tracking, User Dashboard
- Full user dashboard: Orders, Scheduled, Subscriptions, Wishlist, Addresses, Payments, Invoices, Rewards, Coupons, Notifications, Profile, Settings, AI history, Recently viewed
- Order detail with animated timeline
- Live tracking page: map (Mapbox), progress bar, ETA, partner card, call/chat buttons
- Realtime status updates via Supabase Realtime

## Phase 5 — Admin CMS
- Role-gated admin (Super Admin, Manager, Inventory, Delivery Manager) using user_roles + RLS
- Product/category/inventory CRUD, orders queue, customers, coupons, banners, homepage sections, blogs/recipes, notifications, delivery partners, scheduled orders, analytics dashboard, support tickets, SEO, AI knowledge base

## Phase 6 — AI Assistant, Legal, Polish
- Floating AI assistant (nutrition, recipes, storage, order support, cart suggestions) — streaming, context-aware
- Legal pages: Privacy, Terms, Refund, Cancellation, Shipping, Return, Cookie, Data Protection, Contact, About, FAQ, Careers, Press, Accessibility, Community
- Performance pass (lazy loading, image optimization, Lighthouse >95), a11y pass, SEO pass, mobile polish

---

## What I need from you
1. **Approve this phased approach** (vs. trying to cram it into one turn)
2. **Confirm start with Phase 1** (foundation + new homepage). I'll show it, you react, we iterate, then move to Phase 2.
3. **Payments:** Stripe now, Razorpay when you have credentials? Or wait?
4. **Mapbox token** for tracking — do you have one, or should I use a free OSM/Leaflet fallback in Phase 4?

Reply "go" and I'll start Phase 1 immediately.
