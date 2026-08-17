ALTER TABLE public.rider_withdrawals 
ADD COLUMN IF NOT EXISTS approved_by uuid REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS paid_by uuid REFERENCES auth.users(id);

-- Update RLS policies to allow admins to see the new columns
-- (Grants are already present on the table, and RLS policies for admin access exist)
