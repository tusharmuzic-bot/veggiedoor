# Implementation Plan - Payment Gateway, Support System, and Delivery Areas

This plan outlines the steps to replace test payments with real Razorpay integration, implement a public support form with admin management, and surface real delivery areas on the storefront.

## User Review Required

> [!IMPORTANT]
> The project already has Razorpay integrated for both checkout and rider payouts. This plan focuses on ensuring the "live" mode is fully functional and providing the requested Support and Delivery Areas features.

- **Payment Gateway**: We will verify the Razorpay "live" credentials flow and ensure the checkout process correctly captures real payments.
- **Support System**: We will add a "Contact Us" page and a corresponding Admin tab to manage tickets.
- **Delivery Areas**: We will add a section to the storefront showing covered areas and their delivery radius.

## Proposed Changes

### Payment & Checkout
- Verify `src/lib/order-confirm.server.ts` handles live Razorpay orders.
- Ensure `src/routes/_authenticated/checkout.tsx` uses the active gateway configured in Admin.

### Support System
- **Database**: Create `public.support_tickets` table with RLS.
- **Frontend**: Add `src/routes/support.tsx` with a contact form.
- **Admin**: Add "Support" tab to `src/routes/admin.tsx` or a new `src/routes/admin.support.tsx`.

### Delivery Areas
- **Frontend**: Add a "Coverage" section to `src/routes/index.tsx` or a dedicated `src/routes/delivery.tsx` using `src/lib/delivery-areas.ts`.
- **UI**: Display the 28km radius and list covered Jammu neighborhoods (Gandhi Nagar, Trikuta Nagar, etc.).

## Technical Details

### Database Schema
```sql
CREATE TABLE public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id),
  name text NOT NULL,
  email text NOT NULL,
  subject text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'open', -- open, in_progress, resolved
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.support_tickets TO authenticated;
GRANT INSERT ON public.support_tickets TO anon;
GRANT ALL ON public.support_tickets TO service_role;

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can insert a ticket" ON public.support_tickets FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Admins can view and update all tickets" ON public.support_tickets FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));
```

### Components & Routes
- `src/lib/support.functions.ts`: Server functions for submitting and managing tickets.
- `src/routes/support.tsx`: Public route for the contact form.
- `src/components/admin/SupportManager.tsx`: Admin UI for managing tickets.
