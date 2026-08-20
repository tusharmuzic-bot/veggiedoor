# Order Accessibility and Clickability Overhaul

Fix order records to be universally clickable and accessible via dedicated detail pages for both administrators and customers.

## User Review Required

> [!IMPORTANT]
> I will update the Admin and Customer order lists to ensure Order Numbers and "Details" buttons are functional links. The customer-facing "Details" links will be set to open in a new tab by default to preserve their dashboard context, as requested.

## Technical Details

### Admin Portal (`/admin/orders`)
- Update the Order Number column to be a functional `<Link>`.
- Ensure the "Open" button in the Action column is a robust link to `/admin/orders/$id`.
- Verify the row-level click handler in `src/routes/admin.orders.tsx` correctly propagates navigation.

### Customer Dashboard (`/_authenticated/account/orders`)
- Update `OrderRow` in `src/routes/_authenticated/account.orders.tsx` to ensure the Order Number is a primary link.
- Add `target="_blank"` to the "Details" buttons in the order list for better multi-tasking.
- Verify that clicking an order correctly routes to `/account/orders/$id`.

### Routing Verification
- Confirm `src/routes/admin.orders.$id.tsx` and `src/routes/_authenticated/account.orders.$id.tsx` are correctly registered in the route tree and load data based on the route parameter.
- Ensure "Back" buttons in detail views correctly preserve filter state via search param propagation.
