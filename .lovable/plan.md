# Plan: Order Quick View Pop-up Implementation

Implement a consistent order "Quick View" pop-up across both Customer and Admin dashboards as requested, while maintaining the existing deep-link detail pages.

## User Interface Changes

### 1. New Shared Component: `OrderQuickView`
- Create `src/components/veggie/OrderQuickView.tsx` using shadcn/UI `Dialog`.
- This component will wrap the content currently found in the detail pages (`src/routes/_authenticated/account.orders.$id.tsx` and `src/routes/admin.orders.$id.tsx`).
- It will accept `orderId`, `isAdmin`, and `isOpen` as props.
- It will handle its own data fetching using `useQuery` (TanStack Query) for both admin and customer contexts.
- Content will include:
  - Header with order number, status, and date.
  - Items list with images and totals.
  - Status timeline.
  - Payment details and history.
  - Action buttons (Track, Download Invoice, Cancel).

### 2. Update Customer Orders List (`src/routes/_authenticated/account.orders.tsx`)
- Import `OrderQuickView`.
- Add state `[selectedOrderId, setSelectedOrderId]` and `[isQuickViewOpen, setIsQuickViewOpen]`.
- Modify the order card to trigger the Quick View when clicking the order number or the "Details" button.
- Remove `target="_blank"` from the `Link` to prevent accidental new tabs if we want to encourage the pop-up, or keep it as a secondary option.

### 3. Update Admin Orders List (`src/routes/admin.orders.tsx`)
- Import `OrderQuickView`.
- Add similar state management for the pop-up.
- Modify the table row `onClick` and the "Details" button to open the Quick View instead of navigating.
- Provide a clear link within the Quick View to "View Full Page" for advanced admin actions (like driver assignment or refund processing) if they aren't fully ported to the pop-up initially.

## Technical Details

### 1. Data Fetching Refactor
- Extract the core order fetching logic from `src/routes/_authenticated/account.orders.$id.tsx` and `src/routes/admin.orders.$id.tsx` into reusable hooks or server functions if not already present.
- Ensure RLS is respected (Customer vs Admin).

### 2. Consistency
- The Quick View will use the same styling as the existing `GlassPanel` components.
- Ensure responsiveness for the pop-up (full screen on mobile, centered modal on desktop).

## Verification Plan

### Manual Verification
1. Log in as a customer:
   - Navigate to "My Orders".
   - Click an order.
   - Verify the Quick View pop-up appears with correct details.
2. Log in as an admin:
   - Navigate to "Admin > Orders".
   - Click a table row.
   - Verify the Quick View pop-up appears with admin-specific information (Customer profile, driver, verification).
3. Check mobile responsiveness for both views.

### Automated Tests
- Run existing Playwright smoke tests to ensure order navigation hasn't regressed.
- Add a new smoke test for the pop-up interaction.
