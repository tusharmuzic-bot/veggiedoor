# Newsletter Management System Implementation Plan

Implement a professional newsletter system with double opt-in, admin management, and customizable email templates.

## User Review Required

> [!IMPORTANT]
> The implementation uses server-side verification and rate limiting to prevent spam.

## Proposed Changes

### 1. Database & Schema
- Create `newsletter_subscriptions` table if not fully implemented.
- Add `verified_at`, `verification_token`, `last_attempt_at`, and `ip_address` columns.
- Implement RLS policies (admin read/write, public insert with limits).
- Add `GRANT` statements for `authenticated` and `service_role`.

### 2. Backend Functions (`src/lib/newsletter.functions.ts`)
- Implement `listSubscribers` for the admin portal.
- Implement `exportSubscribersCsv` for data portability.
- Update `subscribeToNewsletter` with:
    - Double opt-in (send verification instead of welcome).
    - Rate limiting (check `last_attempt_at` by IP).
    - Email template variable injection.
- Create `verifySubscription` server function for the opt-in link.

### 3. Admin Portal (`src/routes/admin.newsletter.tsx`)
- Build a new dashboard for managing subscribers.
- Status filters (Active, Pending, Unsubscribed).
- Bulk actions (Delete, Resend Verification).
- CSV Export button.

### 4. CMS Settings (`src/routes/admin.settings.tsx`)
- Add "Newsletter Templates" section.
- Rich text/textarea editors for Verification and Welcome email bodies.
- Variable documentation for the admin user.

### 5. Frontend UI
- Update `Footer2` to handle "Verification sent" state.
- Create a public `/newsletter/verify` route for the opt-in landing page.

## Technical Details
- **Verification**: HMAC-signed tokens to prevent tampering.
- **Rate Limiting**: IP-based tracking stored in the database to prevent abuse.
- **Analytics**: PostHog tracking for successful verifications and unsubscribes.
