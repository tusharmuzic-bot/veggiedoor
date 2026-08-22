# Manual Verification Checklist: Enhanced Order Operations & Security Fixes

This checklist provides step-by-step instructions to manually verify the security fixes and feature enhancements implemented for VeggieDoor.

## 1. Security: Order Update Column Tampering
**Internal ID:** `orders_update_column_tampering`
**Fix:** Restricts non-admin users from updating sensitive financial or identity columns in the `orders` table via a database trigger.

### Verification Steps:
1. **Login as a Customer.**
2. **Identify an existing order** belonging to your account.
3. **Open Browser Console** and attempt to update a sensitive field using the Supabase client:
   ```javascript
   const { data, error } = await supabase
     .from('orders')
     .update({ total: 0, payment_status: 'paid' })
     .eq('id', 'YOUR_ORDER_ID');
   console.log(data, error);
   ```
4. **Expected Result:** The request may succeed or partially succeed, but the database trigger `enforce_order_customer_update` will have **reverted** the `total` and `payment_status` to their original values.
5. **Verify:** Fetch the order again to confirm the values remain unchanged.

---

## 2. Order Quick View: Full Financial Breakdown
**Requirement:** The order pop-up must show full details including coupons, taxes, and fees without navigating away.

### Verification Steps:
1. **Navigate to "My Orders"** (Customer) or **"Admin > Orders"** (Admin).
2. **Click an Order Row** to trigger the Quick View pop-up.
3. **Inspect the "Total" section** in the right sidebar (or bottom on mobile).
4. **Expected Result:** You should see a detailed breakdown:
   - Subtotal (Sum of items)
   - Applied Coupon Discount (if any)
   - Delivery Fees
   - Taxes
   - Final Total
5. **Verify Payment Details:** Ensure the "Payment Details" card shows the correct Method (e.g., Razorpay/COD), Status, and Transaction ID.

---

## 3. Customer Quick View (Admin Portal)
**Requirement:** Admins should be able to view customer profiles and history in a pop-up directly from the customer list or order view.

### Verification Steps:
1. **Navigate to Admin > Customers.**
2. **Click a Customer Row.**
3. **Expected Result:** A "Customer Details" pop-up opens showing:
   - Name, Email, Phone, and Member Since date.
   - Lifetime Stats (Total orders, Total spend, Avg order value).
   - Complete Order History table.
4. **Deep Linking Test:** Click an order inside the Customer History table.
5. **Expected Result:** The pop-up should switch to the **Order Quick View** for that specific order. The URL should update to include `?orderId=...`.

---

## 4. Deep Linking & Browser History
**Requirement:** Quick views should sync with the URL and support back/forward navigation.

### Verification Steps:
1. **Open an Order Quick View.**
2. **Copy the URL** from the address bar or use the "Copy Link" button in the pop-up.
3. **Open the copied link** in a new browser tab.
4. **Expected Result:** The page loads the order list AND automatically opens the correct Quick View pop-up.
5. **Browser Navigation:** Close the pop-up, then press the browser's "Back" button.
6. **Expected Result:** The pop-up should re-open.

---

## 5. Security: Internal Notes Exposure
**Internal IDs:** `order_internal_notes_no_admin_select_gap`, `orders_admin_notes_exposed_to_customer`
**Fix:** Moved admin-only notes to a separate table `order_internal_notes` with strict RLS.

### Verification Steps:
1. **Login as Admin** and add an internal note to an order.
2. **Login as the Customer** who owns that order.
3. **Open the Order Quick View.**
4. **Expected Result:** The "Admin Notes" section must **not** be visible.
5. **Direct Table Access (Console):**
   ```javascript
   const { data } = await supabase.from('order_internal_notes').select('*');
   ```
6. **Expected Result:** As a customer, `data` should be empty or return a permission error.

---

## 6. Access Audit Logs
**Requirement:** Access to sensitive order details must be logged.

### Verification Steps:
1. **Navigate to Admin > Orders.**
2. **Open an Order Quick View.**
3. **Scroll to "Status Timeline"** in the pop-up (as Admin).
4. **Expected Result:** You should see entries like "Order viewed in admin_detail" (these are filtered out for customers but recorded in the DB).
5. **Verify for Customers:** Open the same order as a Customer.
6. **Expected Result:** The "Status Timeline" should **not** show the "access_log" entries.
