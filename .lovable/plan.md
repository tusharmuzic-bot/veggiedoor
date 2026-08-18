# Plan: Mobile Responsiveness, Layout & UX Optimization

This plan focuses on systematically auditing and fixing layout issues across the VeggieDoor application to ensure a world-class mobile experience without breaking desktop or tablet layouts.

## Technical Details

- **Tailwind CSS v4**: Use responsive utilities (`sm:`, `md:`, `lg:`, `xl:`, `2xl:`).
- **Mobile-First**: Apply base styles for mobile and override for larger screens.
- **Flexbox/Grid**: Use flexible containers instead of fixed pixel widths.
- **Touch Targets**: Ensure minimum 44x44px for clickable elements.
- **Horizontal Overflow**: Identify and fix elements using `max-width: 100%` and `overflow-x-auto` where appropriate.

## User-Facing Changes

### 1. Global Layout & Document
- **Audit**: Scan for `overflow-x` issues.
- **Fix**: Apply `max-width: 100vw` and `box-sizing: border-box` safely.
- **Safe Areas**: Ensure content respects mobile status bars and home indicators.

### 2. Navigation & Header
- **Storefront**: Optimize the header to collapse into a mobile-friendly menu (hamburger) if shared elements overflow.
- **Bottom Navigation**: Verify `MobileBottomNav` is always visible and doesn't obscure content.

### 3. Homepage & Hero
- **3D Elements**: Adjust scale and positioning for small viewports.
- **Typography**: Responsive font sizes for the high-contrast serif headers.

### 4. Shop & Product Pages
- **Product Grid**: Adjust columns (1 on small mobile, 2 on large mobile, 3+ on tablet/desktop).
- **Product Cards**: Ensure Add to Cart buttons and price labels fit within the card width.
- **Details**: Stack image and info vertically on mobile.

### 5. Checkout & Cart
- **Cart Sidebar/Page**: Ensure quantity controls and totals are fully visible.
- **Checkout Form**: Single-column layout for mobile inputs.
- **Map Selection**: Responsive height with touch-friendly markers.

### 6. Dashboards (Customer, Admin, Rider)
- **Admin Sidebar**: Ensure it collapses correctly and uses a slide-over pattern on mobile.
- **Rider Dashboard**: Large, one-hand friendly touch targets for status updates.
- **Tables**: Use card-based layouts or horizontal scrolling with clear indicators for admin tables.

### 7. Modals & Dialogs
- **Responsive Modals**: Convert wide modals to full-screen or bottom-sheet drawers on small screens.

## Implementation Phases

1. **Global Styles**: Fix baseline overflow and padding.
2. **Storefront Audit**: Hero, Catalog, Search, Basket.
3. **Transactional Audit**: Checkout, Payment, Order Status.
4. **Dashboard Audit**: Customer Account, Rider Portal.
5. **Admin Audit**: CMS Sidebar, Logistics, Orders, Data Tables.
6. **Regression Testing**: Verify desktop layouts are unchanged.
