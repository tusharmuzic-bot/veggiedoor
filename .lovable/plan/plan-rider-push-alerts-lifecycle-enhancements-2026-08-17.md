# Plan - Rider Push Alerts & Lifecycle Enhancements

Implement push and in-app alerts for riders when orders are assigned, and verify the onboarding logging lifecycle.

## User Review Required
> [!IMPORTANT]
> This plan uses the browser's native Notification API for push alerts. Users must grant permission in their browser to receive these.

## Proposed Changes

### Logistics & Order Assignment
- **Admin Assignment Logic**: Update `OrderAssignmentManager` in `src/routes/admin.logistics.tsx` to trigger a push notification to the selected rider when an order is assigned.
- **Push Notification Service**: Create `src/lib/notifications.functions.ts` to handle server-side notification dispatching (simulated push for now using browser notifications + database-backed alerts).

### Rider Portal Alerts
- **In-App Alert System**: Add a notification listener to `src/routes/rider.dashboard.tsx` that shows a toast and a permanent alert badge when new orders are assigned.
- **Real-time Subscription**: Use Supabase Realtime to listen for changes to the `orders` table where `driver_id` matches the current rider.

### Lifecycle & Onboarding
- **Logging Verification**: Ensure `src/routes/rider.onboarding.tsx` correctly records all stages in `rider_logs`.
- **RBAC Refinement**: Double-check `src/routes/__root.tsx` to ensure riders are strictly redirected and no storefront links remain.

## Technical Details

### Database / Backend
- Ensure `rider_logs` table has policies allowing riders to insert their own logs.
- Use `supabase.channel('order-assignments')` for real-time alerts.

### Components
- `RiderNotificationListener`: A headless component to mount in the Rider Dashboard.
- `PushAlertToggle`: A setting in `rider.profile.tsx` to request browser notification permissions.

## Verification Plan

### Automated Tests
- Run `verify_rider_flow.py` (updated) to confirm:
  1. Rider signup -> Onboarding stages log correctly.
  2. Order assignment -> Rider receives alert.
  3. RBAC -> Riders cannot access `/admin` or `/shop`.

### Manual Verification
- Sign in as a rider.
- Open Admin panel in another tab.
- Assign an order to the rider.
- Confirm toast and alert appear in the rider dashboard.
