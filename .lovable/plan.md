## Approach

This is a big surface area (15+ account routes, 10+ admin routes, dozens of tables). To ship value without weeks of churn and regressions, I'll work in audit-first phases. Each phase produces a runnable, testable improvement, and I stop after each to show you what changed before starting the next.

I will **not** rewrite pages that already work correctly against the DB — I'll only touch what's actually placeholder, broken, or out of sync.

---

## Phase 0 — Audit (I do this first, no code changes)

Walk every `/account/*` route + every `/admin/*` counterpart and record for each:

- Is the data real (Supabase query) or hardcoded/placeholder?
- Do writes persist? (submit, refresh, verify)
- Does it invalidate cache / show live updates?
- Does the admin CMS show the same record?

Deliverable: a short audit table posted in chat (route → status → gap). You approve which gaps to fix before I touch code.

## Phase 1 — Account home tiles + orders/tracking sync

- `/account` landing: replace any placeholder stats with live counts (orders by status, wishlist count, rewards balance, active order card linking to `/track/:id`).
- Orders list + detail: verify Supabase queries, product slug lookups, invoice download, cancel, reorder.
- Live tracking: verify realtime status stream and map; make sure admin status changes appear on customer screen without refresh (already partially wired via `order-realtime.ts`).

## Phase 2 — Profile / Settings / Shopping / Payment / Addresses persistence

- Every editable field: verify write → refresh → still there.
- Fix any "Save" button that toasts success but doesn't persist.
- Apply defaults (address, payment, delivery window) in checkout from `user_preferences` / `profiles.default_address_id`.
- Address book: confirm add/edit/delete/set-default work; map picker returns valid lat/lng.

## Phase 3 — Rewards / Coupons / Notifications / Support / AI / Wishlist

- Rewards page: read from `reward_ledger`; show balance, history, referrals from `referrals`.
- Coupons page: available (public active), used (from `coupon_redemptions`), expired.
- Notifications: bell + `/account/notifications` from `notification_deliveries`; mark read/unread; prefs persist to `notification_preferences`.
- Support: raise ticket → `support_tickets`; message thread → `support_ticket_messages`; admin sees + can reply from `/admin/messages`.
- AI conversations: list/rename/delete/continue from `ai_conversations` + `ai_messages`.
- Wishlist: add/remove/move-to-cart/share; admin analytics card on `/admin/customers` (top wished items).

## Phase 4 — Admin CMS mirror + realtime

- Confirm every customer write appears in the corresponding admin view (orders, tickets, addresses, coupons used, rewards granted, wishlist).
- Confirm realtime cache invalidation is registered for each involved table in `src/lib/realtime-cache.ts`.
- Add missing admin views where gaps exist (e.g. per-customer drawer showing orders + addresses + tickets + wishlist).

## Phase 5 — QA sweep

- Console + network clean on every account route.
- Playwright smoke: signup → set profile → add address → add to cart → checkout → track → cancel → refund path, admin sees each step.

---

## What I need from you

1. **Approve this phased approach** (or tell me to compress phases).
2. **After Phase 0 audit**, you'll get the concrete gap list and choose what's in scope. I won't refactor pages that already work correctly — that's the biggest risk in a request this size.

## Technical notes (for reference)

- All customer data already has tables (see project schema): `orders`, `order_items`, `addresses`, `payment_methods`, `wishlist_items`, `reward_ledger`, `referrals`, `coupons`, `coupon_redemptions`, `notification_deliveries`, `notification_preferences`, `support_tickets`, `support_ticket_messages`, `ai_conversations`, `ai_messages`, `user_preferences`, `profiles`.
- Realtime sync is centralized in `src/lib/realtime-cache.ts` — new tables only need to be added to `TABLE_INVALIDATIONS` there.
- No schema migrations expected in Phases 1–3 unless the audit finds a missing column; Phase 4 may add a `customer_activity` admin view.
- Admin ↔ customer session isolation (separate `storageKey`) stays intact.
