# Plan - Enhanced Notifications: Accessibility, Filtering, and Performance

Improve the notification system by implementing keyboard navigation, category preference integration, infinite scroll performance improvements, and automated unit testing.

## User Review Required

> [!IMPORTANT]
> - Category filtering will now respect user preferences set in the "Notification Settings".
> - Infinite scroll will show a visible skeleton state while loading older notifications.

## Proposed Changes

### Accessibility & Keyboard Navigation
- Add `aria-labels` to all interactive elements in `AvatarNotifications.tsx`.
- Implement `onKeyDown` handlers for notification items and category filters.
- Ensure the popover trigger announces unread counts to screen readers.
- Add keyboard support for the "Load More" trigger.

### Category Filtering & Preferences
- Update `NotificationBell.tsx` to filter the `availableCategories` based on user-enabled categories in `notification_preferences`.
- Pass the filtered category list to `AvatarNotifications`.
- Ensure the server-side `getNotificationsServer` correctly handles the category filter for paginated results.

### Performance & Loading UI
- Implement `NotificationSkeleton` components for initial load and infinite scroll "loading more" states.
- Update `AvatarNotifications.tsx` to render skeletons when `isLoading` or `isLoadingMore` is true.
- Add a progress indicator for infinite scroll.

### Unit Testing
- Create `tests/unit/notifications.test.ts` using Vitest.
- Test `getNotificationsServer` logic:
  - Verify category filtering returns correct records.
  - Verify infinite scroll page offsets and `hasMore` logic.
  - Mock Supabase response for isolated server function testing.

## Technical Details

### Components
- `src/components/ui/avatar-notifications.tsx`: Add ARIA roles, keyboard listeners, and skeleton UI.
- `src/components/veggie/NotificationBell.tsx`: Fetch and merge user preferences with available categories.

### Server Functions
- `src/lib/notifications.server.functions.ts`: Refine `getNotificationsServer` to ensure robust pagination and filtering.

### Testing
- `tests/unit/notifications.test.ts`: Unit tests for the data layer.

## Schedule
1. **Accessibility & UI**: Update `AvatarNotifications` with ARIA, keyboard support, and skeletons.
2. **Logic & Preferences**: Update `NotificationBell` to respect user settings.
3. **Server Layer**: Verify and refine server functions for pagination/filtering.
4. **Validation**: Write and run unit tests.
