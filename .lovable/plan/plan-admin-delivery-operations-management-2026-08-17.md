# Plan: Admin Delivery & Operations Management

Implement comprehensive admin tools for managing shop operations, delivery slots, rider availability, and dynamic pricing, secured by RBAC.

## Database Changes
- Create `public.delivery_slots` table to manage time windows and daily limits.
- Create `public.rider_availability` table for scheduling and real-time status.
- Create `public.shop_operating_hours` table (or integrate into `site_settings`).
- Create `public.dynamic_pricing_rules` table for surge pricing or area-based adjustments.
- Enable RLS on all new tables and grant permissions to `authenticated` (admin-restricted) and `service_role`.
- Add `GRANT` statements for every new table.

## Admin Features
- **Shop Hours**: UI to toggle shop open/closed and set recurring weekly hours.
- **Delivery Slots**: CRUD for time windows (e.g., 9 AM - 12 PM) with per-slot capacity.
- **Rider Availability**: Dashboard to view and manage active riders and their schedules.
- **Dynamic Pricing**: Tool to set base delivery fees, surge multipliers, and free delivery thresholds.
- **Role Guards**: Update `src/lib/admin-permissions.ts` to include `operations` section restricted to `admin`, `super_admin`, and `delivery_manager`.

## User Interface
- Add new sidebar items under a "Logistics" or "Operations" group in `src/routes/admin.tsx`.
- Implement new routes:
  - `/admin/operations/hours`
  - `/admin/operations/slots`
  - `/admin/operations/riders`
  - `/admin/operations/pricing`

## Security & Verification
- Verify `super_admin` and `admin` roles can access all new routes.
- Verify that the `vd_admin_at` cookie guard correctly prevents unauthorized access.
- Audit role checks to ensure `delivery_manager` only sees logistics-relevant tabs.

## Technical Details
- Use `TanStack Query` for data fetching and mutations.
- Leverage `supabase` client for RLS-scoped interactions.
- All server-side logic resides in `src/routes/admin.*.tsx` loaders or imported `.functions.ts`.
