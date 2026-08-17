# Rider Dashboard and Real-Time Tracking Implementation Plan

Add a dedicated rider portal with secure sign-in, an order dashboard, and high-fidelity real-time location tracking for VeggieDoor.

## User Experience
- **Rider Sign-in**: A specialized login screen for riders (via `/rider/login`).
- **Rider Dashboard**: View assigned orders, update delivery status, and see a live map of their own real-world location.
- **Admin Visibility**: The existing Admin Logistics panel will now show real GPS-based locations of active riders instead of simulated Jammu grid coordinates.
- **Persistence**: Tracking remains visible even when riders are waiting for orders, as long as they are "Online".

## Technical Implementation

### 1. Database & Security (Supabase)
- **New Role**: Add `rider` to `public.app_role` enum.
- **RLS Update**:
    - Update `public.rider_availability` to allow riders to update their own `last_location` and `status`.
    - Grant `authenticated` role access to `rider_availability` for location updates.
- **New RPC**: Create `update_rider_location(_lat numeric, _lng numeric)` security definer function to handle high-frequency updates safely.

### 2. Frontend Components
- **Rider Auth**: Create `src/routes/rider.login.tsx` for rider-specific authentication.
- **Rider Dashboard**: Create `src/routes/rider.dashboard.tsx` with:
    - Real-time GPS location tracking using the browser's Geolocation API.
    - Integration with `rider_availability` to push location updates every 10-30 seconds.
    - Order list view for status updates (`out_for_delivery`, `delivered`).
- **Location Service**: Create a dedicated hook `use-rider-location.ts` to manage `navigator.geolocation` and Supabase sync.

### 3. Admin & Logistics Integration
- **Real Maps**: Replace the mock grid in `src/routes/admin.logistics.tsx` with a real map view (or high-fidelity coordinate-based grid) that pulls from `rider_availability.last_location`.
- **Order Assignment**: Ensure order assignment in Admin updates the `rider_availability` table and notifies the rider.

### 4. Logic & Safeguards
- **Battery Optimization**: Use `watchPosition` with high accuracy only when "Online".
- **Path Protection**: Route guards for `/rider/*` to ensure only users with the `rider` role can access.

## Verification Plan
- **Mock GPS**: Use browser developer tools to simulate location changes and verify updates in the Admin Logistics panel.
- **End-to-End**: Sign in as a rider, toggle "Online", verify appearance in Admin, assign an order, and update status from the rider dashboard.
