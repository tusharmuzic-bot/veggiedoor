# Implementation Plan - Rider Application, Earnings & Payout Integration

This plan implements the complete rider lifecycle: from enhanced recruitment applications (with documents/photos) to production-ready earnings history and real-world bank detail verification.

## User Review Required

> [!IMPORTANT]
> The "real account" transfer requires valid RazorpayX credentials in your Lovable environment. I will implement the logic, but the actual transfer depends on these keys being active.

- **Rider Recruitment**: Applicants now submit KYC documents and photos directly on the Careers page.
- **Admin Review**: A new recruitment dashboard in /admin allows reviewing photos/documents before approval.
- **Rider Earnings**: Enhanced dashboard with pending vs available balance and a full withdrawal history.

## Proposed Changes

### Database & Schema
- Add `kyc_documents_url` (JSONB) and `photo_url` to `rider_applications`.
- Ensure `rider_wallets` tracks `pending_earnings` and `total_withdrawn` correctly.

### Storefront (Public)
- **Careers Page**: Upgrade the "Join the Fleet" form to include file uploads for KYC (Aadhar/License) and a profile photo.

### Admin Portal (/admin)
- **Logistics Dashboard**: Enhance the "Recruitment" tab to show applicant photos, documents, and a status flow (Pending -> Reviewing -> Approved/Rejected).
- **Rider Management**: Connect the "Register Rider" flow to actually pull from approved applications.

### Rider Portal (/rider)
- **Earnings Dashboard**: Add a detailed history section showing every payout, its status (Pending/Paid/Failed), and reference IDs.
- **Bank Details**: Ensure real-time validation of bank accounts when riders update their profile.

## Technical Details

- **File Storage**: Use Supabase Storage for rider documents and photos with restricted access.
- **Server Functions**: 
  - Update `submitRiderApplication` to handle multiple file uploads.
  - Implement `getRiderPayoutHistory` for the dashboard.
- **State Management**: TanStack Query for real-time status updates in the admin recruitment list.

