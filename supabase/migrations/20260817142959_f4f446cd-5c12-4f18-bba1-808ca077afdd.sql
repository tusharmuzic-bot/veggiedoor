ALTER TABLE public.rider_availability 
ADD COLUMN IF NOT EXISTS onboarding_completed boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS photo_url text,
ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

-- Update RLS policies to allow riders to manage their own records
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'rider_availability' AND policyname = 'Riders can manage own availability'
    ) THEN
        CREATE POLICY "Riders can manage own availability"
        ON public.rider_availability
        FOR ALL
        TO authenticated
        USING (auth.uid() = user_id)
        WITH CHECK (auth.uid() = user_id);
    END IF;
END $$;

GRANT SELECT, INSERT, UPDATE ON public.rider_availability TO authenticated;
