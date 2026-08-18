-- Reset existing draft items to ensure clean seeding if necessary, but keep existing ones if they are active
-- We already saw some data (10 categories, 28 products), but let's ensure we have high-quality items for the E2E flow.

-- Seed Categories (Idempotent)
INSERT INTO public.categories (name, slug, description, hero_image_url, is_active, emoji, sort_order)
VALUES 
  ('Leafy Greens', 'leafy-greens', 'Fresh, crisp greens for your daily nutrition.', 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&q=80&w=800', true, '🥬', 1),
  ('Root Vegetables', 'root-vegetables', 'Earth-grown essentials for hearty meals.', 'https://images.unsplash.com/photo-1518977676601-b53f02ac6d31?auto=format&fit=crop&q=80&w=800', true, '🥕', 2),
  ('Exotic', 'exotic', 'Premium produce from around the globe.', 'https://images.unsplash.com/photo-1523348837708-15d4a09cfac2?auto=format&fit=crop&q=80&w=800', true, '🥑', 3),
  ('Fruits', 'fruits', 'Sweet, juicy, and naturally delicious.', 'https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&q=80&w=800', true, '🍎', 4)
ON CONFLICT (slug) DO UPDATE SET 
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  hero_image_url = EXCLUDED.hero_image_url,
  is_active = EXCLUDED.is_active,
  emoji = EXCLUDED.emoji,
  sort_order = EXCLUDED.sort_order;

-- Seed Products (Idempotent)
-- We'll use a temporary function to handle the ID lookups and inserts safely
DO $$
DECLARE
    cat_id uuid;
BEGIN
    -- Spinach
    SELECT id INTO cat_id FROM public.categories WHERE slug = 'leafy-greens';
    INSERT INTO public.products (name, slug, description, price_per_unit, unit, category_id, image_url, stock, is_active, pricing_mode, emoji, base_weight_grams, is_bestseller)
    VALUES ('Organic Spinach', 'organic-spinach', 'Clean, pre-washed organic spinach leaves.', 40.00, '250g', cat_id, 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?auto=format&fit=crop&q=80&w=800', 100, true, 'per_unit', '🥬', 250, true)
    ON CONFLICT (slug) DO UPDATE SET price_per_unit = EXCLUDED.price_per_unit, image_url = EXCLUDED.image_url, is_active = true, is_draft = false;

    -- Carrots
    SELECT id INTO cat_id FROM public.categories WHERE slug = 'root-vegetables';
    INSERT INTO public.products (name, slug, description, price_per_unit, unit, category_id, image_url, stock, is_active, pricing_mode, emoji, base_weight_grams, is_seasonal)
    VALUES ('Farm Fresh Carrots', 'farm-carrots', 'Sweet and crunchy carrots harvested daily.', 60.00, '1kg', cat_id, 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?auto=format&fit=crop&q=80&w=800', 150, true, 'per_unit', '🥕', 1000, true)
    ON CONFLICT (slug) DO UPDATE SET price_per_unit = EXCLUDED.price_per_unit, image_url = EXCLUDED.image_url, is_active = true, is_draft = false;

    -- Avocado
    SELECT id INTO cat_id FROM public.categories WHERE slug = 'exotic';
    INSERT INTO public.products (name, slug, description, price_per_unit, unit, category_id, image_url, stock, is_active, pricing_mode, emoji, base_weight_grams)
    VALUES ('Hass Avocado', 'hass-avocado', 'Creamy, perfectly ripe exotic avocados.', 180.00, 'pc', cat_id, 'https://images.unsplash.com/photo-1523049673857-eb18f1d7b578?auto=format&fit=crop&q=80&w=800', 50, true, 'per_unit', '🥑', 1)
    ON CONFLICT (slug) DO UPDATE SET price_per_unit = EXCLUDED.price_per_unit, image_url = EXCLUDED.image_url, is_active = true, is_draft = false;

    -- Apples
    SELECT id INTO cat_id FROM public.categories WHERE slug = 'fruits';
    INSERT INTO public.products (name, slug, description, price_per_unit, unit, category_id, image_url, stock, is_active, pricing_mode, emoji, base_weight_grams, is_bestseller)
    VALUES ('Jammu Apples', 'jammu-apples', 'Sweet and juicy apples from the orchards of Jammu.', 120.00, '1kg', cat_id, 'https://images.unsplash.com/photo-1560806887-1e4cd0b6bcd6?auto=format&fit=crop&q=80&w=800', 200, true, 'per_unit', '🍎', 1000, true)
    ON CONFLICT (slug) DO UPDATE SET price_per_unit = EXCLUDED.price_per_unit, image_url = EXCLUDED.image_url, is_active = true, is_draft = false;
END $$;
