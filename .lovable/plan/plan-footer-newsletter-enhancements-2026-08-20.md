# Plan - Footer & Newsletter Enhancements

Implement a set of requested features for the footer and newsletter system, including admin preview, unsubscribe logic, validation, feedback, and tracking.

## User Review Required

> [!IMPORTANT]
> The newsletter subscription table `newsletter_subscriptions` is currently a placeholder in the code. I will create the actual database table to support the unsubscribe functionality.

- **Unsubscribe Link**: I will use a simple HMAC-based signed link for the unsubscribe flow to avoid requiring a separate login for users to opt out.
- **Analytics**: I will integrate PostHog tracking as requested for social icons and newsletter submissions.

## Proposed Changes

### Database & Backend
- Create `newsletter_subscriptions` table with `email`, `status` (active/unsubscribed), and `metadata`.
- Update `src/lib/newsletter.functions.ts` to check for active subscription before sending and to handle the new table.
- Create `src/routes/api/public/unsubscribe.ts` to handle opt-out requests.

### Email Templates
- Update `src/lib/email-templates/newsletter-subscription.tsx` to include a footer with an unsubscribe link.

### Newsletter UI & Validation
- Update `src/components/ui/footer-v2/index.tsx` to include Zod-based client-side email validation.
- Add inline error messages below the input field.
- Ensure the loading spinner (already partially implemented) is clearly visible and integrated with the button state.
- Add PostHog event tracking for the "Join" button click.

### Social Links
- Update `src/components/ui/footer-v2/index.tsx` to track clicks on social icons using PostHog.

### Admin CMS
- Add a "Live Preview" panel in `src/routes/admin.settings.tsx` that renders the `Footer2Demo` component in real-time as settings are changed.

## Technical Details
- **Validation**: Using `z.string().email()` for robust checking.
- **Tracking**: `posthog.capture('newsletter_subscribed', { email })` and `posthog.capture('social_link_clicked', { platform })`.
- **Admin Preview**: Using a `GlassPanel` in the settings route to show a scaled-down or responsive preview of the footer.
