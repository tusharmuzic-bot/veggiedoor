# Plan - Enhanced Order Management and Communication UI

Implement a comprehensive admin interface for managing email templates, an advanced refund approval workflow, and a robust order audit timeline.

## User-facing changes

- **Email Template Editor**: A new section in Admin Settings to edit subjects and bodies for order confirmation, status updates, and refund notifications using placeholders like `{{name}}` and `{{order_number}}`.
- **Refund Approval Workflow**:
    - Admins can now request, approve, or reject refunds.
    - Captures internal notes for decisions.
    - Automatically updates order totals and invoice data upon approval.
- **Order Audit Timeline**:
    - A detailed, chronological list of all actions taken on an order (cancellations, refunds, status updates).
    - Includes timestamps, the person who performed the action, and any provided reasons/notes.

## Technical Details

### Database Schema Changes
- Create `public.refund_requests` table to track the approval workflow (pending, approved, rejected).
- Add `internal_note` to `public.order_status_events` if not present.
- Create `public.order_audit_log` (or enhance `order_status_events`) to store a unified timeline of customer and admin actions.
- Add `template_type` (email vs in-app) to `notification_templates`.

### Backend Implementation
- **New Server Functions**:
    - `submitRefundRequest`: Creates a pending refund record.
    - `approveRefund`: Finalizes the refund, updates `orders.refund_status`, recomputes totals, and sends notification.
    - `rejectRefund`: Rejects the request with an internal note.
    - `getOrderAuditLog`: Fetches a combined list of events from `order_status_events` and `admin_activity_log`.
- **Template Engine**:
    - Update `sendTemplatedNotification` to prioritize database templates over hardcoded defaults.

### Frontend Implementation
- **Admin Settings**: Add "Notification Templates" tab to `src/routes/admin.settings.tsx`.
- **Order Details**:
    - Replace the basic refund button with a workflow-aware UI.
    - Add an "Audit Log" tab or section in the order details page.
    - Display internal nodes and actor identity in the timeline.

## Security
- All new server functions will be protected by `requireAdmin` middleware.
- RLS policies will ensure only admins can see audit logs and internal notes.
