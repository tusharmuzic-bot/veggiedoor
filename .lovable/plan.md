
# VeggieDoor Notification Ecosystem

Massive scope — I'll ship it in phases so you can review after each. Every phase leaves the site in a working state.

## Phase 1 — Foundation (DB + core delivery)
- New tables:
  - `notification_campaigns` — admin-authored campaigns (title, body, image, icon, category, priority, cta_label, cta_link, theme, bg_color, animation, display_ms, schedule_at, expires_at, repeat_rule, status: draft/scheduled/sending/sent/paused/archived, targeting JSONB, created_by, sound_key).
  - `notification_deliveries` — per-recipient row (campaign_id, user_id, sent_at, delivered_at, opened_at, clicked_at, dismissed_at, converted_order_id). Powers analytics + per-user history.
  - `notification_preferences` — per-user toggles by category + master mute + sound mute.
  - `announcement_bar` — homepage bar (message, cta_label, cta_link, bg, fg, active, starts_at, ends_at, countdown_at, priority).
  - `flash_sales` + `flash_sale_items` — sale window + product overrides (sale_price, per-product opt-in), auto activate via `starts_at`/`ends_at`.
  - `sound_assets` — uploadable sounds (key, url, volume, enabled) — replaces per-action URL kept in localStorage today.
- Extend existing `notifications` table only if needed; new schema lives beside it so current order/system pings keep working.
- RLS: campaigns admin-only write; deliveries readable only by owner + admin; preferences owner-only; announcement_bar public read (active window); flash_sales public read (active window).
- Grants + triggers for `updated_at`, plus a trigger to fan-out `notification_campaigns` → `notification_deliveries` when a campaign is published (audience resolved server-side).

## Phase 2 — Delivery & realtime on the site
- Rewrite `src/components/veggie/NotificationBell.tsx`:
  - Reads `notification_deliveries` joined with `notification_campaigns` for the current user.
  - Realtime INSERT subscription → new toast + sound + bell bump.
  - Categories filter, mark read/unread, delete, save, deep-link CTA that routes via TanStack Router (`/product/$slug`, `/track/$id`, `/videos/$slug`, external URLs, etc.).
- Toast popup (lower-right) using existing `sonner` Toaster, custom card renderer with thumbnail, progress bar, CTA, close, glass styling. Respects prefs + `prefers-reduced-motion`.
- Homepage announcement bar component wired to `announcement_bar` (active window + countdown).
- Flash-sale badge on `ProductCard` + product page; price/QuantitySelector picks flash price when active.
- Server function `publishCampaign` — resolves targeting (all / segment / user IDs / cart-abandoners / spend threshold / product buyers / area / pincode / VIP / new / returning) and inserts deliveries in batch; also inserts a `notifications` row per user for the existing bell path so nothing double-fires (we'll consolidate on the new table and retire the legacy one at the end of Phase 2).
- Scheduling via `pg_cron` every minute → `/api/public/hooks/publish-scheduled` (apikey guard) that publishes due campaigns and flips flash-sale status.

## Phase 3 — CMS
New route `/admin/notifications` with tabs:
- **Campaigns**: list, filter, create/edit/duplicate/archive/pause/resume, schedule, preview (renders the exact toast + bell card), targeting builder with live audience-count preview, analytics per campaign (delivered/opened/clicked/dismissed/CTR/conversions/revenue via join to `orders`), bulk publish/delete.
- **Flash sales**: product picker, sale price, window, auto-notify toggle (creates a campaign on activation), countdown preview.
- **Announcement bar**: WYSIWYG editor + live preview + schedule.
- **Sound manager**: upload/replace/preview/delete sounds in `cms-media`, per-action mapping, volume.
- Order-status auto-notifications: a config panel that enables/disables + edits templates for each order state; trigger on `orders` status change inserts a delivery per template.

## Phase 4 — Customer preferences
- `/account` gets a "Notifications" tab: master toggle, per-category toggles, sound mute, browser push opt-in (Phase 5 stub for now — no service worker push in this pass).

## Phase 5 — QA
- Vitest coverage for targeting resolver + flash-sale price selection.
- Playwright script that publishes a campaign as admin and verifies bell + toast + deep-link on a signed-in customer.

## Out of scope (call out now)
- Web Push / FCM / email / SMS delivery — this pass is in-app only (bell + toast + announcement bar). I can add push in a follow-up; it needs a service worker + VAPID keys and, for SMS/email, a paid provider.
- A/B testing on campaigns.

## Technical notes
- All admin writes gated by `has_role(auth.uid(),'admin')` (already in place).
- Analytics counters computed via SQL views on `notification_deliveries` to keep the CMS list fast.
- Targeting stored as JSONB with a resolver server fn; new segments = add a resolver branch, no schema change.
- Sound + haptics reuse `src/lib/sfx.ts` and `src/lib/haptics.ts` with a new `campaign` key.
- The existing admin in-memory notification center (`src/lib/admin-notifications.ts`) stays for background job pings — this is a separate customer-facing system.

---

Approve and I'll start with Phase 1 (the migration). Want me to include web-push (service worker + VAPID) in scope, or keep it in-app only for now?
