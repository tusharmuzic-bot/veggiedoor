# Notification Optimistic Updates & Reliability Improvements

Implement optimistic updates for "Mark all as read" in the notification system. This ensures the UI responds instantly while providing robust error recovery and multi-tab synchronization.

## User Review Required

> [!IMPORTANT]
> The current "Mark all as read" implementation uses a retry strategy before updating the UI. The new approach will update the UI immediately and only revert if the backend request fails after multiple retries.

- **Optimistic UI:** The unread badge will disappear immediately when "Mark all read" is clicked.
- **Auto-Rollback:** If the database update fails after 3 retries, the badge and unread status will reappear, and a toast will inform the user.
- **Sync Health:** Enhanced monitoring to ensure local state matches the database.

## Proposed Changes

### Frontend - Storefront

#### [NotificationBell.tsx](src/components/veggie/NotificationBell.tsx)
- Refactor `markAll` to use an optimistic update pattern.
- Store the previous state (snapshot) before applying changes.
- Implement a robust rollback mechanism that restores the snapshot if the backend operation fails after all retries.
- Enhance `BroadcastChannel` synchronization to include the optimistic state.

### Frontend - Components

#### [Notification2.tsx](src/components/ui/notification2/index.tsx)
- Ensure the loading state and "Mark all read" button disable state are correctly handled during the asynchronous operation.

### Testing

#### [E2E Tests](tests/e2e/notifications_sync.spec.ts)
- Add a new test case for "Rapid repeated clicks" on "Mark all read".
- Add a test case for "Concurrent tab actions" where multiple tabs attempt to mark as read simultaneously.
- Add a test case for "Simulated failure and rollback" to verify UI consistency.

## Technical Details

- **Optimistic State Management:** Use a functional state update pattern to keep a reference to the previous state.
- **Exponential Backoff:** Maintain the existing retry logic but move the UI update to the beginning of the function.
- **Rollback Logic:** Wrap the Supabase call in a try-catch-finally block where the catch/failure branch triggers the state restoration.
- **Conflict Resolution:** Use the `opened_at` timestamp as a version/id to ensure tabs don't overwrite each other with stale data.

