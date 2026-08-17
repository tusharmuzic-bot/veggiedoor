# Plan: Rider Registration, History, and Access Control

Implement self-service registration for delivery partners, enhance the rider dashboard with history, and enforce strict RBAC boundaries.

## Proposed Changes

### Database & Backend
- Add `signupRider` server function in `src/lib/rider.functions.ts` to handle user creation and role assignment.
- Ensure `updateOrderStatusRider` releases the rider (sets status to `available`) when an order is delivered.
- Add `GRANT` permissions to allow riders to insert into `rider_availability` during signup.

### Frontend Routes & Components
- **`src/routes/rider.signup.tsx`**: New route for rider registration.
- **`src/routes/rider.login.tsx`**: Add link to signup and maintain QR-only access logic.
- **`src/routes/rider.dashboard.tsx`**:
    - Ensure "Mark Delivered" button is prominent.
    - Display "Past Deliveries" section using `getRiderOrderHistory`.
- **`src/routes/_authenticated/route.tsx`**: Add redirect logic for riders to prevent access to customer profile pages.
- **`src/routes/admin.tsx`**: Verify existing rider block and ensure consistent behavior.
- **`src/routes/index.tsx`**: Ensure the "Rider Portal" link is correctly pointing to the signup/login with `source=qr`.

## Technical Details
- **Signup Logic**: Uses `supabase.auth.signUp` followed by a server function call to assign the role via `supabaseAdmin` and create the `rider_availability` row.
- **RBAC**: Uses `fetchUserRoles` to determine if the user has the `rider` role and redirect accordingly.
- **QR Access**: The `source=qr` check is a client-side gate on the login/signup pages to discourage public access.

## Verification Plan
- Place a test order.
- Sign up as a new rider.
- Log in and accept/deliver the order.
- Verify the order appears in history and disappears from admin live tracking.
- Test access to `/admin` and `/profile` while logged in as a rider.
