-- Add KYC and photo columns to rider_applications
ALTER TABLE public.rider_applications 
ADD COLUMN IF NOT EXISTS kyc_documents_url jsonb,
ADD COLUMN IF NOT EXISTS photo_url text;

-- Update status check to include new review states
ALTER TABLE public.rider_applications
DROP CONSTRAINT IF EXISTS rider_applications_status_check;

ALTER TABLE public.rider_applications
ADD CONSTRAINT rider_applications_status_check 
CHECK (status IN ('pending', 'reviewing', 'approved', 'rejected'));

-- Ensure service_role has access (Supabase Cloud)
GRANT ALL ON public.rider_applications TO service_role;
GRANT SELECT, INSERT ON public.rider_applications TO anon;
GRANT SELECT, UPDATE ON public.rider_applications TO authenticated;
