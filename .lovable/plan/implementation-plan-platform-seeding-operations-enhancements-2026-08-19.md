# Implementation Plan - Platform Seeding & Operations Enhancements

Establish a functional delivery ecosystem by seeding essential data and wiring recruitment & assignment flows.

## User Review Required

> [!IMPORTANT]
> - I will seed test users for Admin, Rider, and Customer roles.
> - The Careers page will be updated to include a functional recruitment form for Delivery Partners.

## Proposed Changes

### 1. Data Seeding (Supabase Migrations)
- **Categories & Products**: Seed a diverse set of real products (vegetables, fruits, herbs) with realistic pricing and images to populate the storefront.
- **Roles & Users**: Create initial test accounts for Admin, Rider, and Customer roles.

### 2. Recruitment Flow (Storefront & Admin)
- **Careers Page**: Add a "Join VeggieDoor" section with a recruitment form for riders.
- **Rider Applications**: Create a `rider_applications` table to track new signups.
- **Admin Approval**: Add a "Recruitment" tab in Admin Logistics to review and approve applications.

### 3. Order Assignment & Notification (Admin)
- **Assignment Logic**: Wire the "Fleet" and "Assign" tabs in `admin.logistics.tsx` to correctly update order status and set `driver_id`.
- **Rider Notification**: Ensure the `sendRiderNotification` function correctly broadcasts to the rider's dashboard.

### 4. RBAC & Security Verification
- **Route Guards**: Verify that role boundaries are strictly enforced across Storefront, Admin, and Rider areas.

## Technical Details
- Use `supabaseAdmin` for account creation.
- Add `rider_applications` table with RLS and admin-only management.
- Update `CareersPage` component with a new recruitment form.
