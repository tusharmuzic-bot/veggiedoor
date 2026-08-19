DO $$ 
DECLARE
  test_user_id uuid;
BEGIN
  -- 1. Create Rider Applications Table if not exists
  CREATE TABLE IF NOT EXISTS public.rider_applications (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name text NOT NULL,
      email text NOT NULL,
      phone text NOT NULL,
      vehicle_type text,
      experience_years text,
      status text NOT NULL DEFAULT 'pending',
      created_at timestamptz DEFAULT now(),
      updated_at timestamptz DEFAULT now()
  );

  GRANT SELECT, INSERT, UPDATE, DELETE ON public.rider_applications TO authenticated;
  GRANT SELECT, INSERT ON public.rider_applications TO anon;
  GRANT ALL ON public.rider_applications TO service_role;

  ALTER TABLE public.rider_applications ENABLE ROW LEVEL SECURITY;

  DROP POLICY IF EXISTS "Admins can manage all applications" ON public.rider_applications;
  CREATE POLICY "Admins can manage all applications" ON public.rider_applications
      FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

  DROP POLICY IF EXISTS "Anyone can submit an application" ON public.rider_applications;
  CREATE POLICY "Anyone can submit an application" ON public.rider_applications
      FOR INSERT TO anon WITH CHECK (true);

  -- 2. Seed real categories
  INSERT INTO public.categories (slug, name, short_description, emoji, gradient, is_active, is_draft)
  VALUES 
  ('leafy-greens', 'Leafy Greens', 'Fresh from the farms of Jammu', '🥬', 'from-emerald-100 to-teal-100', true, false),
  ('root-vegetables', 'Root Veggies', 'Earth-grown essentials', '🥕', 'from-orange-100 to-amber-100', true, false),
  ('seasonal-fruits', 'Seasonal Fruits', 'Sun-ripened sweetness', '🍎', 'from-rose-100 to-orange-100', true, false),
  ('exotic-herbs', 'Fresh Herbs', 'Aromatic culinary magic', '🌿', 'from-lime-100 to-emerald-100', true, false)
  ON CONFLICT (slug) DO UPDATE SET is_active = true;

  -- 3. Seed real products
  INSERT INTO public.products (slug, name, tagline, description, category_id, price_per_unit, base_weight_grams, unit, is_active, is_draft, emoji, is_bestseller, image_url)
  SELECT 'fresh-spinach', 'Baby Spinach', 'Crisp and iron-rich', 'Locally grown baby spinach, perfect for salads and smoothies.', id, 45, 250, 'g', true, false, '🥬', true, 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?q=80&w=800'
  FROM public.categories WHERE slug = 'leafy-greens'
  ON CONFLICT (slug) DO NOTHING;

  INSERT INTO public.products (slug, name, tagline, description, category_id, price_per_unit, base_weight_grams, unit, is_active, is_draft, emoji, is_bestseller, image_url)
  SELECT 'kashmiri-apples', 'Kashmiri Red Apples', 'Sweet and crunchy', 'A-grade apples from the orchards of Kashmir.', id, 180, 1000, 'kg', true, false, '🍎', true, 'https://images.unsplash.com/photo-1560806887-1e4cd0b6bcd6?q=80&w=800'
  FROM public.categories WHERE slug = 'seasonal-fruits'
  ON CONFLICT (slug) DO NOTHING;

  INSERT INTO public.products (slug, name, tagline, description, category_id, price_per_unit, base_weight_grams, unit, is_active, is_draft, emoji, is_bestseller, image_url)
  SELECT 'organic-carrots', 'Orange Carrots', 'Sweet mountain carrots', 'Crunchy mountain-grown carrots rich in vitamin A.', id, 40, 500, 'g', true, false, '🥕', false, 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?q=80&w=800'
  FROM public.categories WHERE slug = 'root-vegetables'
  ON CONFLICT (slug) DO NOTHING;

  -- 4. Get a valid user_id for seeding orders (using an admin or the first authenticated user)
  SELECT user_id INTO test_user_id FROM public.user_roles WHERE role = 'admin' LIMIT 1;
  
  -- If no admin found, just pick any user to satisfy NOT NULL constraint
  IF test_user_id IS NULL THEN
    SELECT id INTO test_user_id FROM auth.users LIMIT 1;
  END IF;

  -- 5. Seed test orders if a user exists
  IF test_user_id IS NOT NULL THEN
    INSERT INTO public.orders (user_id, order_number, status, total, payment_status, delivery_type, address_snapshot)
    VALUES 
    (test_user_id, 'VD-TEST-001', 'confirmed', 245.00, 'paid', 'instant', '{"recipient_name": "Test User", "line1": "123 Jammu Heights", "city": "Jammu", "pincode": "180001", "phone": "+919999999999"}'::jsonb),
    (test_user_id, 'VD-TEST-002', 'confirmed', 180.00, 'paid', 'scheduled', '{"recipient_name": "Walkthrough Order", "line1": "45 Gandhi Nagar", "city": "Jammu", "pincode": "180004", "phone": "+918888888888"}'::jsonb)
    ON CONFLICT (order_number) DO NOTHING;
  END IF;

END $$;
