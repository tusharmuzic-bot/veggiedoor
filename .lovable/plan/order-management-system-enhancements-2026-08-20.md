# Order Management System Enhancements

Implement advanced search/filters, order cancellation flow, refund workflow, and automated notifications.

## User Review Required

> [!IMPORTANT]
> The email notification system requires a working SMTP or email provider configuration. I will implement the logic using the existing `notification_deliveries` and `role_email_logs` infrastructure, which integrates with the project's email dispatch system.

## Proposed Changes

### 1. Advanced Search and Filters (Admin Orders)
- Enhance the Admin Orders list with structured filters for Payment Method and Customer details.
- Add persistent search for recipient phone and name using JSONB querying on `address_snapshot`.
- Implement a "Filter by Delivery Slot" option.

### 2. Order Cancellation & Refund Workflow
- **Admin Side:**
  - Add "Cancel Order" and "Issue Refund" buttons to order details.
  - Implement a cancellation reason modal that records the reason in `order_status_events`.
  - Add refund status tracking to the `orders` table (e.g., `refund_status`).
- **Customer Side:**
  - Update `account/orders/$id` to show cancellation reasons and refund status.
  - Ensure totals reflect refunds (partial or full) in the UI.

### 3. Automated Notifications
- **Status Updates:** Trigger emails automatically when an order is cancelled or moves to "confirmed", "out_for_delivery", or "delivered".
- **Refund Notification:** Send email when a refund is processed.
- **Infrastructure:** Use `createServerFn` handlers to wrap DB updates and trigger email logs.

### 4. Database & Backend
- Add `cancellation_reason` and `refund_status` (enum: `none`, `pending`, `completed`, `failed`) to the `orders` table via migration.
- Create server functions for `cancelOrder` and `processRefund`.

## Technical Details
- **Schema Update:** `ALTER TABLE orders ADD COLUMN cancellation_reason text, ADD COLUMN refund_status text DEFAULT 'none';`
- **Server Functions:** `src/lib/admin-order.functions.ts` will be updated with cancellation and refund logic.
- **UI Components:** New `CancellationModal` and `RefundPanel` components for the Admin portal.
- **Translations:** Add necessary Hindi/English strings to dictionaries.
