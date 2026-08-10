# Security Audit Report: VeggieDoor Platform
Generated on: 2026-08-10

## 1. Overview
This report summarizes the security posture of the VeggieDoor database and application logic, focusing on server-side enforcement of business rules and protection of sensitive functions.

## 2. Server-Side Enforcement (Triggers)
The system uses `SECURITY DEFINER` triggers to prevent client-side data tampering. These triggers override client-supplied values with server-calculated data.

| Finding ID | Finding Description | Trigger Enforcement Behavior | Status |
| :--- | :--- | :--- | :--- |
| `order_items_pricing` | Fabricating line-item prices | `enforce_order_item_pricing`: Recomputes unit prices from the master `products` table and ignores client values. | **Mitigated** |
| `order_totals` | Forging order totals | `enforce_order_totals_on_insert`: Zeroes out `total`, `subtotal`, and `delivery_fee` on insert, forcing server re-calculation. | **Mitigated** |
| `payment_status` | Forging payment status | `enforce_order_payment_on_insert`: Forces `payment_status` to 'pending' and `payment_method` to null on insert. | **Mitigated** |
| `order_integrity` | Modifying sensitive fields | `enforce_order_customer_update`: Prevents customers from updating totals, payment state, or OTPs after order creation. | **Mitigated** |
| `referral_fraud` | Manipulating referral credits | `enforce_referral_credit_amount`: Resets referral credits to a fixed default (₹100) and forces 'pending' status. | **Mitigated** |
| `coupon_abuse` | Overriding coupon amounts | `enforce_coupon_redemption_amount`: Re-validates coupon values against the `coupons` table during order placement. | **Mitigated** |
| `invoice_tampering` | Manual invoice number entry | `set_invoice_number`: Automatically generates serial invoice numbers, ignoring client-provided strings. | **Mitigated** |

## 3. Function Access Hardening
As of the latest security hardening (Migration `95ee79e2`), all `PUBLIC` and `anon` execution rights have been revoked from sensitive functions.

### Restricted Functions
- **`publish_campaign`**: Admin-only. Revoked from `PUBLIC`.
- **`verify_delivery_otp`**: Authenticated-only. Server-side validation with attempt logging.
- **Internal Triggers**: Execution revoked from all roles except `service_role`.

## 4. Mitigation Status
- **Pricing & Totals**: 100% Server-Authoritative.
- **Access Control**: RLS enabled on all 40+ tables with `has_role` checks.
- **Audit Logging**: `order_status_events` and `admin_notifications` track all lifecycle changes.
- **Linter Flags**: Remaining `WARN` flags are intentional for `has_role` (public read required for RLS) and user actions (OTP verification).

---
*Report ends.*
