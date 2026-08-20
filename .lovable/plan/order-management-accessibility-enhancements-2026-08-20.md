# Order Management & Accessibility Enhancements

This plan implements pagination for both Admin and Customer order lists, adds robust error handling for CSV exports, introduces bulk actions for administrators, and enhances E2E testing with accessibility reporting.

## User-facing changes

- **Pagination**: Navigate through long order lists with ease on both Admin and Customer dashboards.
- **Bulk Actions**: Administrators can now select multiple orders to update their status simultaneously.
- **Export Reliability**: Clear error messages and retry options if a CSV export fails.
- **Accessible Navigation**: Improved keyboard and screen reader support for all order-related links and controls.

## Technical details

- **Admin Order List (`src/routes/admin.orders.tsx`)**:
  - Implement bulk selection logic (select all, toggle individual).
  - Add a bulk action bar that appears when orders are selected.
  - Refine existing pagination to be fully accessible (ARIA labels, focus management).
  - Update `exportCSV` to handle errors gracefully with detailed toast messages.
- **Customer Order List (`src/routes/_authenticated/account.orders.tsx`)**:
  - Add server-side pagination support (currently fetches 200 rows).
  - Implement a pagination UI component matching the site's aesthetic.
- **Testing (`tests/e2e/order_navigation.spec.ts`)**:
  - Integrate Playwright's `axe-core` for automated accessibility checks.
  - Create a custom reporter logic to output accessibility findings clearly in test results.

## Security & Permissions

- Bulk actions will be protected by the existing `requireAdmin` middleware on server functions.
- RLS policies on the `orders` table already restrict data access based on `auth.uid()` and admin roles.
