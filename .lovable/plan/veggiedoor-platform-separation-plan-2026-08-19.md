# VeggieDoor Platform Separation Plan

This plan restructures the VeggieDoor application into three distinct, professional experiences: Public Customer Storefront, Admin CMS, and Rider Portal. It ensures proper routing, layout isolation, navigation separation, and role-based access control.

## 1. Platform Architecture & Routing Separation

Restructure `src/routes/__root.tsx` to strictly isolate layouts and global components.

- **Storefront Layout**: Renders AnnouncementBar, Header, MobileBottomNav, etc., only for public routes.
- **Admin Layout**: Completely removes storefront chrome; uses `admin.tsx` sidebar/layout.
- **Rider Layout**: Completely removes storefront chrome; uses a new rider-specific navigation shell.
- **RBAC Redirection**: Strengthen existing logic to ensure Riders cannot access Storefront/Admin, and Customers cannot access Admin/Rider areas.

## 2. Public Storefront Cleanup

Remove all rider-specific entry points and leaks from the customer-facing website.

- **Navigation**: Verify `nav_items` database table does not contain Rider or Admin links for the `header` or `footer` menus.
- **QR Code Removal**: Remove the "Rider Portal (QR Emulation)" link and icon from `src/routes/index.tsx`.
- **Rider Onboarding/Wallet**: Ensure these components are only reachable under `/rider/*`.
- **Careers Page**: Add a "Join VeggieDoor" section to the Careers page (if exists) or create one, providing a professional path for rider applicants without exposing operational tools.

## 3. Admin CMS Isolation

Ensure `/admin/*` is a professional business management environment.

- **Route Protection**: Use server-side `verifyAdminCookie` loader and client-side `AdminGate` for all `/admin` sub-routes.
- **Product & Category Management**: Verify full CRUD functionality is present and correctly seeds the public catalog.
- **Logistics Control**: Ensure Admin can manage Fleet, Slots, Hours, and Payouts.

## 4. Rider Portal Isolation

Establish `/rider/*` as a dedicated delivery operations portal.

- **Rider Layout**: Create or refine a mobile-first layout for riders that includes assigned orders, earnings, wallet, and profile.
- **Navigation**: Provide a rider-only menu (Dashboard, Orders, Earnings, Profile, Logout).
- **Access Control**: Enforce `rider` role via Supabase RLS and application-level guards.
- **Privacy**: Ensure riders can only see their own orders, earnings, and financial data.

## 5. Implementation Steps

1.  **Restructure Root Layout**: Modify `src/routes/__root.tsx` to handle layout branching based on pathname.
2.  **Remove Rider Leaks**: Edit `src/routes/index.tsx` to remove the QR code/rider link.
3.  **Update Navigation Seeds**: Add a migration to clean up any rider/admin links in public `nav_items` and add them to the internal sidebars instead.
4.  **Rider Portal Branding**: Update `src/routes/rider.dashboard.tsx` to use a dedicated RiderHeader/Layout instead of the public `Header`/`Footer`.
5.  **Verify Separation**: Use Playwright to ensure a Customer cannot see Rider/Admin tools, and vice-versa.

## Technical Details

- **Routing**: TanStack Router path-based branching in `__root.tsx`.
- **Layouts**: Move global components (Header, Footer, MobileNav) behind a `!isAdmin && !isRider` guard.
- **Auth**: Supabase RLS + `has_role` security definer function.
- **Navigation**: Database-driven menus via `nav_menus` and `nav_items` tables.
