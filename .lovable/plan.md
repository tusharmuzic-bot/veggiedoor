# Rider Dashboard and Real-Time Tracking Plan

Implement a dedicated rider interface and transition the admin logistics from simulated tracking to real-world GPS tracking.

## User Experience

### Rider Perspective
- **Rider Login**: A focused sign-in page (`/rider/login`) for delivery partners.
- **Rider Dashboard**: A mobile-optimized interface (`/rider/dashboard`) where riders can:
  - Toggle their online status ("Go Online" / "Go Offline").
  - View assigned orders (pending, out for delivery).
  - Update order status with one tap (e.g., "Start Delivery", "Mark Delivered").
  - Automatic background location sharing while online.

### Admin Perspective
- **Real-Time Fleet View**: The logistics map in the admin portal will transition from a simulated Jammu grid to showing riders' actual GPS coordinates.
- **Live Order Status**: Admin tracking will show which rider is carrying which order based on real-time data.

## Technical Details

### Database & Security
- **Role**: Add `rider` to `AppRole` enum.
- **Tables**:
  - `rider_availability`: Ensure it has a `user_id` linked to `auth.users` for secure session management.
  - `orders`: Ensure `driver_id` (UUID) is used for reliable rider-to-order mapping.
- **Functions**: Use the existing `update_rider_location` SECURITY DEFINER function for high-frequency GPS updates.

### Server Functions (`src/lib/rider.functions.ts`)
- `getRiderProfile`: Fetch the current rider's availability record.
- `setRiderOnlineStatus`: Toggle `is_online`.
- `getAssignedOrders`: Fetch orders currently assigned to the authenticated rider.
- `updateOrderStatusRider`: Allow riders to advance order status (Confirmed -> Preparing -> Packed -> Out for Delivery -> Delivered).

### Frontend
- **New Routes**:
  - `src/routes/rider.login.tsx`: Minimal login UI following brand aesthetics.
  - `src/routes/rider.dashboard.tsx`: Responsive dashboard with status cards and location heartbeats.
- **New Hook**:
  - `src/hooks/use-rider-location.ts`: Uses `navigator.geolocation.watchPosition` to sync coords to the backend while the rider is online.
- **Admin Update**:
  - `src/routes/admin.logistics.tsx`: Update `RiderTrackingPanel` to use `last_location` from the database instead of randomized grid positions.

## Verification Plan

### Manual Verification
1. Sign in as a rider on a mobile-width preview.
2. Toggle "Go Online" and confirm location permissions are requested.
3. Advance an order through the lifecycle and confirm the state changes in the main admin orders list.
4. Verify the admin logistics map shows the rider icon at the correct (simulated or real) coordinates.

### Automated Verification
- `tsgo` for type checking across new routes and functions.
- Playwright smoke test to ensure the rider login and dashboard render correctly.
