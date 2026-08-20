# Plan - Fix Order Detail Access and Display

The user reported that order details are not showing when clicking "Open" or navigating directly to the order link, specifically for order `5ef28f5c-5e8b-45b7-a583-bcc596f2c8ed`. Investigation shows that the customer order detail page might be failing due to strict user ID checks or missing data handling, and the admin detail page has a potential malformed ID check that might be too strict or failing.

## User Review Required

> [!IMPORTANT]
> The order ID `5ef28f5c-5e8b-45b7-a583-bcc596f2c8ed` is a valid UUID. If you are logged in as a different user than the one who placed this order, the system will correctly block access for security.

## Proposed Changes

### Frontend - Customer Dashboard
- **Fix Data Loading**: Update `src/routes/_authenticated/account.orders.$id.tsx` to handle cases where product images or metadata might be missing without blanking the entire page.
- **Graceful Error Handling**: Improve the "Order not found" state to provide more diagnostic information if the database query fails.

### Frontend - Admin Dashboard
- **ID Validation**: Relax the regex for UUID validation in `src/routes/admin.orders.$id.tsx` to ensure it doesn't accidentally block valid IDs.
- **Data Reconciliation**: Ensure the admin view correctly pulls all customer info even if the profile is incomplete.

### Backend - Database & RLS
- **Audit RLS Policies**: Verify that the `orders` and `order_items` RLS policies allow `SELECT` for both the owner (`user_id = auth.uid()`) and admins (`has_role(auth.uid(), 'admin')`).
- **Permissions**: Ensure `GRANT SELECT` is present for `authenticated` and `service_role` on `orders`, `order_items`, and `order_status_events`.

## Technical Details
- The current customer route uses `.eq("user_id", user.id)` which is correct for security but will cause a "not found" if accessed by an admin via the customer URL.
- The admin route has a regex check `!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)` which might be too strict for some valid UUID variants.
- The `generateDbInvoice` function in `src/lib/receipt-db.ts` expects specific fields that might be null in older orders, potentially causing crashes during PDF generation or detail rendering.
