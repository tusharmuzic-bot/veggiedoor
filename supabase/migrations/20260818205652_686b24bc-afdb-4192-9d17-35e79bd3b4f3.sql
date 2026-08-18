-- Seed Categories
INSERT INTO public.categories (name, slug, description, hero_image_url, is_active, emoji)
VALUES 
  ('Leafy Greens', 'leafy-greens', 'Fresh, crisp greens for your daily nutrition.', 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&q=80&w=800', true, '🥬'),
  ('Root Vegetables', 'root-vegetables', 'Earth-grown essentials for hearty meals.', 'https://images.unsplash.com/photo-1518977676601-b53f02ac6d31?auto=format&fit=crop&q=80&w=800', true, '🥕'),
  ('Exotic', 'exotic', 'Premium produce from around the globe.', 'https://images.unsplash.com/photo-1523348837708-15d4a09cfac2?auto=format&fit=crop&q=80&w=800', true, '🥑'),
  ('Fruits', 'fruits', 'Sweet, juicy, and naturally delicious.', 'https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&q=80&w=800', true, '🍎')
ON CONFLICT (slug) DO UPDATE SET 
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  hero_image_url = EXCLUDED.hero_image_url,
  is_active = EXCLUDED.is_active,
  emoji = EXCLUDED.emoji;

-- Seed Products
INSERT INTO public.products (name, slug, description, price_per_unit, unit, category_id, image_url, stock, is_active, pricing_mode, emoji, base_weight_grams)
SELECT 
  'Organic Spinach', 'organic-spinach', 'Clean, pre-washed organic spinach leaves.', 40.00, '250g', id, 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?auto=format&fit=crop&q=80&w=800', 100, true, 'per_unit', '🥬', 250
FROM public.categories WHERE slug = 'leafy-greens'
ON CONFLICT (slug) DO UPDATE SET price_per_unit = EXCLUDED.price_per_unit, image_url = EXCLUDED.image_url;

INSERT INTO public.products (name, slug, description, price_per_unit, unit, category_id, image_url, stock, is_active, pricing_mode, emoji, base_weight_grams)
SELECT 
  'Farm Fresh Carrots', 'farm-carrots', 'Sweet and crunchy carrots harvested daily.', 60.00, '1kg', id, 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?auto=format&fit=crop&q=80&w=800', 150, true, 'per_unit', '🥕', 1000
FROM public.categories WHERE slug = 'root-vegetables'
ON CONFLICT (slug) DO UPDATE SET price_per_unit = EXCLUDED.price_per_unit, image_url = EXCLUDED.image_url;

INSERT INTO public.products (name, slug, description, price_per_unit, unit, category_id, image_url, stock, is_active, pricing_mode, emoji, base_weight_grams)
SELECT 
  'Hass Avocado', 'hass-avocado', 'Creamy, perfectly ripe exotic avocados.', 180.00, 'pc', id, 'https://images.unsplash.com/photo-1523049673857-eb18f1d7b578?auto=format&fit=crop&q=80&w=800', 50, true, 'per_unit', '🥑', 1
FROM public.categories WHERE slug = 'exotic'
ON CONFLICT (slug) DO UPDATE SET price_per_unit = EXCLUDED.price_per_unit, image_url = EXCLUDED.image_url;

INSERT INTO public.products (name, slug, description, price_per_unit, unit, category_id, image_url, stock, is_active, pricing_mode, emoji, base_weight_grams)
SELECT 
  'Jammu Apples', 'jammu-apples', 'Sweet and juicy apples from the orchards of Jammu.', 120.00, '1kg', id, 'https://images.unsplash.com/photo-1560806887-1e4cd0b6bcd6?auto=format&fit=crop&q=80&w=800', 200, true, 'per_unit', '🍎', 1000
FROM public.categories WHERE slug = 'fruits'
ON CONFLICT (slug) DO UPDATE SET price_per_unit = EXCLUDED.price_per_unit, image_url = EXCLUDED.image_url;
