-- Update rider_availability grants for signup
GRANT INSERT ON public.rider_availability TO authenticated;

-- Ensure RLS allows riders to update their own availability
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'rider_availability' AND policyname = 'Riders update own availability'
  ) THEN
    CREATE POLICY "Riders update own availability" ON public.rider_availability 
      FOR UPDATE TO authenticated 
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'rider_availability' AND policyname = 'Riders insert own availability'
  ) THEN
    CREATE POLICY "Riders insert own availability" ON public.rider_availability 
      FOR INSERT TO authenticated 
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;
