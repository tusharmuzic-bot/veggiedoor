# Plan: Searchable Filters with Pagination Consistency

Implement a robust search filter for Admin and Customer order lists that integrates with server-side pagination, ensuring URL state persistence and accessibility.

## User Review Required

> [!IMPORTANT]
> The search will be URL-driven (using TanStack Router's `search` params). This ensures that sharing a URL or refreshing the page preserves the search term, current page, and active filters.

- Search results will reset to page 1 automatically when a new term is entered.
- Admin portal will include searchable fields for Order Number, Customer Name, and Phone.
- Customer dashboard will search by Order and Invoice Number.

## Technical Details

### 1. Admin Portal (`src/routes/admin.orders.tsx`)
- Enhance the existing search input to sync with URL parameters (`q`).
- Use a `useEffect` or `onChange` with a slight debounce (or direct navigation) to update the `q` search param.
- Ensure the Supabase query in `useQuery` reacts to the `q` parameter from `useSearch`.
- Update the "Clear Filters" logic to also clear the search query.

### 2. Customer Dashboard (`src/routes/_authenticated/account.orders.tsx`)
- The current implementation already uses `useSearch` for `q`.
- Ensure the search input correctly triggers `navigate` to update the URL.
- Verify that `page` resets to `1` when `q` changes.

### 3. Consistency and UX
- Add ARIA live regions or loading indicators to communicate filtering status.
- Ensure focus is managed or preserved appropriately when the list updates.
- Verify that pagination links preserve the `q` parameter.

## Proposed Changes

### [Admin Portal]

#### [src/routes/admin.orders.tsx]
- Update `validateSearch` to ensure `q` is consistently handled.
- Modify the search input to use the value from the URL and update the URL on change.

### [Customer Dashboard]

#### [src/routes/_authenticated/account.orders.tsx]
- Verify current `q` integration.
- Ensure the search input is accessible and consistent with the Admin portal's behavior.
