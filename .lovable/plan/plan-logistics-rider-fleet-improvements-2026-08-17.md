# Plan - Logistics & Rider Fleet Improvements

Implement order assignment UI, enhance rider tracking details, and verify the end-to-end rider lifecycle.

## User Review Required
> [!IMPORTANT]
> - Order assignment will update the `driver_id` and `driver_name` fields in the `orders` table.
> - Rider tracking cards will now display the rider's name and phone number fetched from `rider_availability`.

## Proposed Changes

### Logistics & Rider Fleet
- **Order Assignment UI**: Add a dedicated section or dialog in the Admin Logistics dashboard to assign pending orders to available riders.
- **Rider Tracking Details**: Update the `RiderTrackingPanel` in `src/routes/admin.logistics.tsx` to explicitly show the rider's full name and phone number on the live tracking cards.
- **Rider Assignment Integration**: Ensure `src/routes/admin.orders.$id.tsx` correctly updates rider status when a rider is assigned to an order.

### End-to-End Verification
- **Rider Signup & Login**: Verify the rider registration and authentication flow on mobile (390px) using Playwright.
- **Order Delivery Flow**: Confirm that an order correctly moves through the lifecycle and disappears from the "Live Tracking" view once marked as delivered.

## Technical Details
- **Logistics Dashboard**: Modify `src/routes/admin.logistics.tsx` to include an "Available Riders" list for order assignment.
- **Rider Tracking**: Update the map and fleet status components in `src/routes/admin.logistics.tsx` to render `rider.name` and `rider.phone`.
- **Testing**: Use Playwright to simulate rider signup, order assignment via admin, and delivery completion.
