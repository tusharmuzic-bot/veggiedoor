
# VeggieDoor — Full Platform Plan

This is a large scope. To ship it well, I'll deliver in **4 phases**, each independently usable. You approve → I build phase 1 → we iterate → next phase.

---

## Phase 1 — Visual polish + full catalog (this turn)

**Typography & feel**
- Swap Fraunces → **Playfair Display** (headlines) + **Plus Jakarta Sans** (body) — warmer, more premium, more engaging.
- Add cinematic scroll animations (Framer Motion): fade-up, stagger reveals, parallax hero.
- Add micro-interactions: card hover lift, image zoom, animated add-to-cart.

**Product imagery**
- Generate high-quality images for **all ~24 products** (vegetables, exotics, herbs, fruits) using premium image gen.
- Category cover images.

**Catalog expansion**
- Expand from 8 → **~30 products** across 8 categories including exotic vegetables (asparagus, artichoke, kale, zucchini, bell peppers, avocado, dragon fruit, kiwi, etc.).

**Search & filters**
- Global search bar with autosuggest (client-side fuzzy).
- Category page filters: price range, organic-only, in-stock, sort (price/popularity/name).

---

## Phase 2 — Commerce (cart, wishlist, checkout)

**Cart & wishlist**
- Persistent cart (localStorage + synced to Cloud when logged in).
- Wishlist with heart toggle on every product card.
- Slide-out cart drawer with quantity/weight editing.

**Auth**
- Email/password + Google sign-in (Lovable Cloud managed).
- User profile with saved addresses.

**Checkout**
- Multi-step: Address → Delivery slot (Instant / Scheduled) → Payment → Confirm.
- **Payments: Stripe** (Lovable's built-in seamless Stripe — no account setup needed on your side).
- Order confirmation email.

**Database (Lovable Cloud)**
- `profiles`, `addresses`, `products`, `categories`, `orders`, `order_items`, `cart_items`, `wishlist_items`, `user_roles`.
- Full RLS: users see their own data; admins see all.

---

## Phase 3 — Live order tracking + user dashboard

**Customer dashboard** (`/account`)
- Orders (past + active), reorder button.
- Addresses, wishlist, profile settings.
- **Live tracking page** per order: status timeline (Placed → Packed → Out for delivery → Delivered) with realtime updates via Supabase Realtime; ETA countdown for Instant orders.

---

## Phase 4 — Admin CMS panel

**Admin panel** (`/admin`, gated by `admin` role in `user_roles`)
- **Dashboard**: revenue, orders today, low-stock alerts.
- **Products CMS**: create/edit/delete, upload images, set price/stock/nutrition, publish/unpublish.
- **Categories CMS**: manage categories & covers.
- **Orders**: view all, update status (drives customer live tracking), refund/cancel.
- **Users**: list users, promote to admin.
- **Content**: hero banners, promo strips, FAQ editor.

**How you'll access admin:**
1. Sign up normally on the site with your email.
2. I'll give you a one-time SQL snippet you paste in Cloud (or I'll seed your email directly if you tell me it now) that grants your user the `admin` role.
3. Visit `/admin` — you're in. Anyone else visiting `/admin` gets bounced to home.

---

## Tech notes
- Stays on TanStack Start + Lovable Cloud (Supabase) + Lovable AI (for the nutrition chatbot, already built).
- All images stored via Lovable Assets (CDN).
- Vendor panel is deferred (future-ready schema, no UI yet) as originally scoped.

---

## What I need from you
1. **Approve this plan** (or tell me what to change/drop).
2. **Your admin email** (optional now — you can also tell me after signup in phase 2).
3. **Confirm Stripe** for payments (recommended, no account setup — Lovable is merchant of record). Or say "Razorpay" and I'll flag that we'd need your Razorpay keys later.

On approval I start **Phase 1** immediately.
