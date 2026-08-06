-- Add onboarding_status to profiles table if it doesn't exist
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'onboarding_status') THEN
        ALTER TABLE public.profiles ADD COLUMN onboarding_status jsonb DEFAULT '[]'::jsonb;
    END IF;
END $$;

-- Update RLS policies (already exist on profiles, but let's ensure authenticated users can update their own onboarding_status)
-- Usually profiles has a policy for users to update their own data.
