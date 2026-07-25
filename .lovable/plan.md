
# Order Management, Live Tracking & Admin Notifications

## Audit findings

The bones are there but the wiring has gaps I'll close:

- **Checkout writes only to a local Zustand store** (`src/lib/store.ts`), not to `public.orders`. That's the root cause of "orders don't sync to CMS". DB has orders/order_items with RLS + realtime already enabled, but nothing INSERTs into it.
- **Admin dashboard** (`admin.index.tsx`) shows static/local stats, not DB-backed live counts.
- **Admin orders page** (`admin.orders.tsx`, 121 lines) is a placeholder — no detail view, no status controls, no invoice.
- **No admin new-order notification + sound**.
- **Track page reads local Zustand**, not the DB order.
- **Address picker** exists but coordinates aren't consistently persisted into `orders.address_snapshot`.
- **Schema gaps**: no `invoice_number`, `platform_fee`, `taxes`, `coupon_code`, `transaction_id`, `special_instructions`, `admin_notes`, `driver_*`, `estimated_delivery_at`, `delivered_at`, `cancelled_at`, `status_history` on orders.

## What I'll build

### 1. Schema migration
Extend `public.orders` with: `invoice_number`, `platform_fee`, `taxes`, `coupon_code`, `transaction_id`, `special_instructions`, `admin_notes`, `estimated_delivery_at`, `delivered_at`, `cancelled_at`, `driver_name`, `driver_phone`, `driver_vehicle`. Add `order_status_events` table (order_id, status, note, actor_id, created_at) with RLS + realtime. Add `admin_notifications` table for the bell (new_order, low_stock, etc.). Extend the `orders.status` check to include `preparing`, `refunded`. Auto-generate `invoice_number` (e.g. `INV-YYYYMM-XXXX`).

### 2. Real DB checkout
- New `placeOrder` server function (`src/lib/orders.functions.ts`) using `requireSupabaseAuth`: revalidates cart via existing `computeOrderTotals`, INSERTs order + items in a transaction, returns `{ orderId, orderNumber, invoiceNumber }`.
- `checkout.tsx` calls it instead of the local `addOrder`, then navigates to `/track/$id`.
- Local `useOrders` becomes a thin cache mirror sourced from DB.

### 3. Live admin dashboard
- Rebuild `admin.index.tsx` with DB-driven tiles: today/pending/preparing/OFD/delivered/cancelled, revenue, AOV, recent orders — via `useQuery` + Supabase realtime channel on `orders` to invalidate.
- New-order badge, recent-orders live list.

### 4. Admin order details + invoice
- `admin.orders.tsx`: filter/search/status tabs, sortable table, click row → detail drawer/page.
- New `admin.orders.$id.tsx`: full details (customer, address with mini Google Map + "Open in Google Maps" nav link, items, totals, timeline from `order_status_events`, driver fields, admin notes).
- Admin can change status, add notes, assign driver — writes an event row per change; existing `notify_order_status_change` trigger sends the customer notification.
- **Invoice**: reuse `src/lib/receipt.ts` upgraded to include invoice number, QR (payment/order URL), and admin "Print" + "Download PDF" actions.

### 5. Admin real-time notifications + sound
- Global `AdminNotificationProvider` mounted in `admin.tsx` layout: subscribes to `orders` INSERTs and `admin_notifications` INSERTs, appends to bell, shows a toast card (customer/order#/total/status).
- Plays a subtle sound (existing `sound_assets` table has assets; wire an admin-only bell chime). Sound on/off toggle stored in `site_settings.admin_notifications` — admin-only.

### 6. Customer live tracking
- `track.$id.tsx`: switch data source to DB (`getOrder` server fn) with realtime subscription; render timeline from `order_status_events`; keep existing `LiveTrackingMap` and feed it real `address_snapshot.latitude/longitude`. Show ETA from `estimated_delivery_at`, driver info when assigned, invoice download, reorder, support.

### 7. Google Maps address fix
- Harden `AddressMapPicker.tsx`: guaranteed lat/lng on save, current-location button reliability, drag-to-refine, service-area validation via `delivery-areas.ts`. Ensure checkout persists coordinates into `address_snapshot`.

### 8. QA
- Place a real order end-to-end via Playwright, assert it appears in `admin.orders` within 2 s (realtime), status changes propagate to `/track/$id`, invoice PDF opens, admin toast+sound fires.

## Technical notes

- All new tables/columns: `GRANT` block + RLS + `authenticated`/`admin` policies; realtime publication for `orders`, `order_status_events`, `admin_notifications`.
- Server fns under `src/lib/orders.functions.ts` with `requireSupabaseAuth`; admin-only fns check `has_role(auth.uid(),'admin')`.
- Google Maps: keep using existing browser key for the map/autocomplete; server calls (reverse-geocoding for admin nav) go through the gateway.
- No new edge functions. Existing DB trigger `notify_order_status_change` already inserts customer notifications — I'll extend it to emit `admin_notifications` rows on INSERT.
- Local `useOrders` store kept for offline fallback but hydrated from DB.

## Out of scope (call out for later)

- Real driver GPS pings (schema is ready; needs a driver app). Live map uses simulated interpolation between store→customer until then.
- SMS / push notifications — blocked on Twilio + push connector setup.
- Email milestones — blocked on `notify.veggiedoor.com` domain re-verification.

Approve and I'll ship steps 1–8 in order, starting with the migration.
