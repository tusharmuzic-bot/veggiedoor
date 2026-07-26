# Account Center audit & Motion toggle removal

## Audit findings

Every menu item you listed already has its own dedicated route file under `src/routes/_authenticated/`, and each renders unique content — nothing is a copy of another page. The pages share one wrapper (`AccountShell`) which shows the sidebar + title on every page; that's why they can *look* similar on a quick glance, but the body content is distinct per route.

Current route → file → status:

| Menu item | Route | Backing file | State |
|---|---|---|---|
| Overview | `/account` | `account.tsx` | Working (profile summary, orders, rewards) |
| My profile | `/account/profile` | `account.profile.tsx` (145 lines) | Editable, saves to `profiles` |
| Orders | `/account/orders` | `account.orders.tsx` (120) | Live list from `orders` |
| Order detail | `/account/orders/:id` | `account.orders.$id.tsx` (118) | Detail + invoice |
| Live tracking | `/account/track` | `account.track.tsx` (67) | Real order + map |
| Wishlist | `/wishlist` | (top-level) | Working via `useWishlist` |
| Addresses | `/account/addresses` | `account.addresses.tsx` (580) | Full CRUD + Google Places + map picker |
| Payment methods | `/account/payment-methods` | `account.payment-methods.tsx` (131) | CRUD + default |
| Coupons & rewards | `/account/rewards` | `account.rewards.tsx` (112) | Ledger + coupons |
| Invite friends | `/account/invite` | `account.invite.tsx` (99) | Referral code + share |
| Inbox | `/account/inbox` | `account.inbox.tsx` (1019) | Realtime deliveries |
| Notification preferences | `/account/notifications` | `account.notifications.tsx` (293) | Per-channel toggles |
| Security & privacy | `/account/security` | `account.security.tsx` (268) | Password, sessions, data export/delete |
| Audit log | `/account/audit` | `account.audit.tsx` (154) | Security events |
| Account settings | `/account/settings` | `account.settings.tsx` (64) | Theme, text size, language, currency |
| Support | `/account/support` | `account.support.tsx` (147) | Tickets |
| AI conversations | `/account/ai` | `account.ai.tsx` (98) | Chat history |

So the routes and DB wiring exist. What's missing vs. your spec is (a) some fields on Profile you listed, (b) a dedicated **Shopping settings** and **Communication settings** split (currently rolled into `/account/settings` and `/account/notifications`), and (c) verification that every Save actually round-trips.

## What I'll do

### 1. Remove the "Reduce motion" toggle (immediate)
- Delete `<ReduceMotionToggle />` from `src/components/veggie/Footer.tsx`.
- Also remove the checkbox row in `/account/settings` labelled "Reduce motion".
- Keep `src/lib/reduce-motion.ts` and `src/lib/motion-prefs.ts` in place so system-level `prefers-reduced-motion` from the OS is still honoured for accessibility (WCAG). Only the user-facing toggle is removed.

### 2. Fill in profile fields
Extend `public.profiles` with the columns your spec calls out that aren't there yet: `date_of_birth`, `gender`, `preferred_language`, `default_address_id`, `bio`. Then add those fields to `/account/profile` with validation + save.

### 3. Split settings into three dedicated pages
- `/account/settings` — Appearance only (theme, text size, language, currency).
- `/account/shopping` — new page: preferred delivery time, default quantity unit, favourite categories, default address, default payment method, delivery notes. All saved to `user_preferences.delivery_preferences` (jsonb).
- `/account/communications` — new page: per-category / per-channel toggles (order updates, promos, blog, recipes, coupons). Wired to `notification_preferences`.

Update `ACCOUNT_NAV` in `AccountShell.tsx` and add the two route files.

### 4. Round-trip verification
For each editable page, verify Save → DB → refresh → same value. Where a Save is missing feedback, add a `toast` and disabled-while-pending state. Report any page that doesn't persist.

## Not doing (unless you confirm)
- No visual redesign — spec says "not a design request".
- No renaming existing routes to your suggested URLs (`/account/coupons` vs `/account/rewards`, `/account/live-tracking` vs `/account/track`). Renames break shared links, PWA install shortcuts, and my existing tests. If you want the URL text changed I'll add redirects rather than move files.
- No Live Chat, no new payment provider integrations, no loyalty-tier engine — those are their own projects.

## Technical notes
- Migration adds nullable columns only; no data loss.
- `user_preferences.delivery_preferences` is already `jsonb` on the row created per-user by trigger, so shopping settings need no schema change.
- `notification_preferences` already has `categories`, `channel_categories`, and per-channel master switches — communications page just needs a UI.

Approve and I'll ship it in one pass.
