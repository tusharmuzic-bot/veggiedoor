-- 1. Create Categories
INSERT INTO public.categories (id, name, slug, description, emoji, gradient, created_at)
VALUES 
  (gen_random_uuid(), 'Leafy Greens', 'leafy-greens', 'Fresh, Vitamin-rich farm-to-table greens.', '🥬', 'from-emerald-100 to-lime-100', now()),
  (gen_random_uuid(), 'Root Vegetables', 'root-vegetables', 'Earth-fresh potatoes, carrots and more.', '🥔', 'from-orange-100 to-amber-100', now()),
  (gen_random_uuid(), 'Exotic Picks', 'exotic', 'Imported and specialty local produce.', '🥑', 'from-purple-100 to-pink-100', now())
ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;

-- 2. Create Products
-- Spinach
INSERT INTO public.products (
  id, name, slug, category_id, tagline, description, price_per_unit, base_weight_grams, 
  emoji, image_url, color_gradient, origin, shelf_life, storage_tips, 
  is_organic, is_bestseller, rating, reviews_count, stock, created_at
)
SELECT 
  gen_random_uuid(), 'Fresh Baby Spinach', 'baby-spinach', id, 'Tender & Nutrient Rich', 
  'Triple-washed baby spinach leaves. Perfect for salads or smoothies.', 45, 250, 
  '🌿', 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?q=80&w=800&auto=format&fit=crop', 
  'from-emerald-50 to-teal-50', 'Jammu Farms', '3-4 Days', 'Keep refrigerated in a breathable bag.',
  true, true, 4.8, 120, 50, now()
FROM public.categories WHERE slug = 'leafy-greens'
ON CONFLICT (slug) DO NOTHING;

-- Carrots
INSERT INTO public.products (
  id, name, slug, category_id, tagline, description, price_per_unit, base_weight_grams, 
  emoji, image_url, color_gradient, origin, shelf_life, storage_tips, 
  is_organic, is_bestseller, rating, reviews_count, stock, created_at
)
SELECT 
  gen_random_uuid(), 'Organic Red Carrots', 'red-carrots', id, 'Sweet & Crunchy', 
  'Local winter carrots, full of flavor and beta-carotene.', 30, 500, 
  '🥕', 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?q=80&w=800&auto=format&fit=crop', 
  'from-orange-50 to-red-50', 'Udhampur', '7-10 Days', 'Store in a cool, dry place or refrigerate.',
  true, true, 4.9, 85, 100, now()
FROM public.categories WHERE slug = 'root-vegetables'
ON CONFLICT (slug) DO NOTHING;

-- Avocado
INSERT INTO public.products (
  id, name, slug, category_id, tagline, description, price_per_unit, base_weight_grams, 
  emoji, image_url, color_gradient, origin, shelf_life, storage_tips, 
  is_organic, is_bestseller, rating, reviews_count, stock, created_at
)
SELECT 
  gen_random_uuid(), 'Hass Avocado', 'hass-avocado', id, 'Creamy & Ripe', 
  'Imported Hass avocados. Rich in healthy fats and perfect for toast.', 180, 1, 
  '🥑', 'https://images.unsplash.com/photo-1523049673857-eb18f1d7b578?q=80&w=800&auto=format&fit=crop', 
  'from-lime-50 to-green-50', 'Imported', '2-3 Days', 'Store at room temperature until ripe, then refrigerate.',
  false, false, 4.5, 42, 20, now()
FROM public.categories WHERE slug = 'exotic'
ON CONFLICT (slug) DO NOTHING;
