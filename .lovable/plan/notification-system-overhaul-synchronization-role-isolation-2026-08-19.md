# Notification System Overhaul: Synchronization & Role Isolation

Fix the notification read-state synchronization bug, implement a robust "Mark all as read" mechanism, and enforce strict role separation between Customer, Admin, and Rider notification centers.

## User Review Required

> [!IMPORTANT]
> - This plan involves modifying database queries and component states to ensure notification read status persists correctly across sessions.
> - We will refine the "Notification Preferences" to ensure internal admin categories are never visible to customers.

- **Role Separation**: Are there any other notification categories besides (Media, Variant, Job, Schedule, CVS Imports, System Messages) that should be hidden from customers?
- **Real-time Sync**: We will be using Supabase Realtime to keep the badge count updated. Should we also add sound alerts for specific notification types?

## Proposed Changes

### Database & Security
- Implement a server-side function (or robust client-side batch update) for "Mark all as read" targeting `notification_deliveries`.
- Verify RLS policies on `notification_deliveries` to ensure users can only see and update their own notifications.

### Frontend Components
#### `src/components/veggie/NotificationBell.tsx` (Customer)
- Update `markAll` to correctly await the Supabase update and refresh the local `items` state.
- Ensure the `unread` badge count is derived from the actual `opened_at` field in the database.
- Filter out admin-specific notification categories from any customer-facing UI.

#### `src/routes/_authenticated/account.notifications.tsx` (Customer Settings)
- Remove `CAT_GROUPS` items related to internal systems (Media, Variant, Job, etc.).
- Add customer-relevant categories: Order Updates, Promotions, Rewards, Account & Security.

#### `src/components/admin/NotificationBell.tsx` (Admin)
- Maintain the separate `AdminNotif` system for background jobs.
- Ensure "Mark all as read" persists its state (currently uses `sessionStorage`, will evaluate if DB persistence is needed for multi-tab sync).

#### `src/components/ui/notification-preferences-panel.tsx`
- Refactor to take a `role` prop to conditionally render categories.
- Ensure the customer view only shows relevant toggles.

### Logic & State Management
- Invalidate the relevant queries (or update the items state) immediately after a "Mark Read" action.
- Ensure the realtime subscription updates the `items` list and `unread` count correctly when a new notification arrives.

## Technical Details
- **Tables**: `notification_deliveries` (customers), `notification_preferences`, `notification_snoozes`.
- **Admin State**: `src/lib/admin-notifications.ts` (currently `sessionStorage`-based, suitable for transient job status).
- **Hooks**: `useAuth` for role-based scoping, `useNotifPrefs` for setting persistence.
- **Verification**: Use Playwright to confirm unread count updates and persists after page reload.
