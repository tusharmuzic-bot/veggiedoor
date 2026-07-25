# Customer Account Center — Full Build

Replace the current profile dropdown with a production-grade account ecosystem. Every menu item gets a real route, real DB persistence, and real UI. No "Coming Soon".

## Scope audit first

Before writing code I'll enumerate what already exists in `src/routes/_authenticated/account.*`, the current profile menu component, and existing tables (`profiles`, `addresses`, `orders`, `notification_preferences`, `notification_deliveries`, `push_subscriptions`, etc.). Reuse everything that works; only build what's missing. This keeps the diff surgical instead of duplicating tables.

## New/expanded database (one migration)

- `user_preferences` — language, currency, theme, font_size, reduced_motion, default_address_id, default_payment_method_id, delivery_preferences jsonb.
- `payment_methods` — kind (card/upi/wallet/cod), brand, last4, upi_vpa (masked), holder_name, is_default, expires_at. **No PANs, no CVVs** — display metadata only, gated by RLS to owner.
- `reward_ledger` + `reward_balances` view — earn/spend rows, computed balance, loyalty tier.
- `referrals` — code, invitee_email, status, credit_amount.
- `coupon_redemptions` — links `coupons` to a user with used_at.
- `support_tickets` + `support_ticket_messages` — subject, category, status, thread.
- `ai_conversations` + `ai_messages` — title, pinned, archived, role/content parts.
- `user_sessions` — device, ip (hashed), user_agent, last_seen_at, current flag (populated from auth events + a server fn).
- `security_events` — password_change, email_change, login, logout_all, 2fa_toggle.
- `data_export_requests` + `account_deletion_requests` — status, requested_at, completed_at.
- `notification_archive` boolean on `notification_deliveries` (extend, don't duplicate).

Every table: GRANTs, RLS scoped to `auth.uid()`, `updated_at` triggers.

## Routes (all under `/_authenticated/account/`)

```text
account/                    -> dashboard tiles + recent activity (already exists, refreshed)
account/profile             -> photo, name, email, phone, DOB, delivery prefs, tier + points
account/orders              -> tabs: Active / Delivered / Cancelled / All; search; invoice DL; reorder; review
account/orders/$id          -> details + timeline + support + reorder
account/track               -> list of active orders -> links to /track/$id
account/wishlist            -> reuse existing store; add "move to cart"
account/addresses           -> list + map picker + Home/Office/Other + default
account/payment-methods     -> managed cards/UPI/wallet metadata + COD toggle
account/rewards             -> balance, tier progress, ledger, coupons (available/used/expired)
account/notifications       -> inbox: filter/search/archive/delete/mark read
account/preferences         -> channel matrix (email/sms/push/whatsapp) × category
account/security            -> password, email, phone, sessions, login history, logout-all, export, delete
account/settings            -> language, currency, theme, font size, a11y, defaults
account/ai                  -> conversation list, rename/pin/delete, resume in AI assistant
account/support             -> tickets list + new ticket + FAQ + contact channels
account/support/$id         -> ticket thread
account/invite              -> referral code, share links, credit history
```

Router already generates from filenames — no manual routeTree edits.

## Profile menu redesign

`ProfileMenu.tsx` becomes a **premium mega-menu** (Apple/Amazon-tier): avatar + name + tier at top, grouped sections (Orders, Wallet, Communications, Settings, Support), each item a real `<Link>` to the routes above. Mobile: full-screen sheet. Desktop: 2-column popover with icons. No "Soon" labels — items removed if truly non-implementable (2FA marked "Enable" with real TOTP wiring, WhatsApp/Push kept as toggles that persist to prefs so future channels light up automatically).

## Backend wiring (TanStack server fns)

- `src/lib/account.functions.ts` — `getAccountSummary`, `updateProfile`, `changePassword`, `changeEmail`, `changePhone`, `logoutAllDevices`, `requestDataExport`, `requestAccountDeletion`.
- `src/lib/payments.functions.ts` — `listPaymentMethods`, `addPaymentMethod` (metadata only), `setDefaultPaymentMethod`, `deletePaymentMethod`.
- `src/lib/rewards.functions.ts` — `getRewardSummary`, `listCoupons`, `redeemReferral`.
- `src/lib/support.functions.ts` — `listTickets`, `createTicket`, `postTicketMessage`.
- `src/lib/ai-conversations.functions.ts` — `listConversations`, `getConversation`, `renameConversation`, `deleteConversation`.

All use `.middleware([requireSupabaseAuth])`. Data exports run a server fn that streams a zipped JSON blob of the user's rows.

## Preferences that persist everywhere

Central `useUserPreferences()` hook (Query + Supabase upsert). Theme, language, currency, font size read from this on every render. Root layout applies `data-theme`, `lang`, and font-scale CSS variable. Sign-in restores from server; guest state uses localStorage and merges on login.

## UI system

- Shared `<AccountShell>` with left rail (desktop) / top tabs (mobile), glass panels, skeletons per section.
- Framer Motion page-fade transitions (already installed), micro-interactions on save.
- Empty states for every list.
- Toasts via existing Sonner setup for every save.

## Real, not fake

- 2FA: TOTP enrollment via `supabase.auth.mfa.enroll` (native), QR + verify, backup codes stored hashed. Not a stub.
- Sessions: pulled from `supabase.auth.listSessions` where available + our `user_sessions` table stamped on sign-in. "Log out from all devices" calls `supabase.auth.signOut({ scope: 'global' })`.
- Data export: real ZIP with profile, orders, addresses, prefs, AI history.
- Account deletion: creates deletion request; server fn (admin) soft-anonymizes on completion.

## QA gate before I hand off

1. Every menu item routes to a mounted component (no 404).
2. Every save round-trips DB → refresh → still there.
3. Sign out → sign back in → theme/language/prefs restored.
4. TypeScript clean, no console errors on any account route.
5. Mobile 375px, tablet 768px, desktop 1440px visually verified via Playwright screenshots on the key pages.

## Delivery order

1. Migration (all tables + RLS + grants).
2. Preferences hook + theme/lang application in root.
3. Profile menu redesign + all route stubs mounted with real shells.
4. Fill each route with real data + save flows.
5. 2FA, sessions, export, deletion.
6. QA sweep + screenshots.

I'll ship this in that order and only mark done after the QA gate passes.
