
-- 1. Correct product details for the ones recently added
DO $$
BEGIN
UPDATE public.products 
SET 
  origin = 'Orchards of Sopore, Kashmir',
  shelf_life = '2-3 weeks refrigerated',
  storage_tips = 'Store in the crisper drawer of your refrigerator, away from strong-smelling foods.',
  nutrition = '[{"label": "Calories", "value": 52, "unit": "kcal"}, {"label": "Carbs", "value": 13.8, "unit": "g"}, {"label": "Fiber", "value": 2.4, "unit": "g"}, {"label": "Vitamin C", "value": 4.6, "unit": "mg"}, {"label": "Potassium", "value": 107, "unit": "mg"}]'::jsonb,
  benefits = ARRAY['Rich in antioxidants', 'High fiber for digestion', 'Supports heart health'],
  cooking_tips_list = ARRAY['Best enjoyed raw as a snack', 'Perfect for fruit salads', 'Great for homemade apple juice']
WHERE slug = 'kashmiri-apples';

UPDATE public.products 
SET 
  origin = 'Local Farms, Jammu',
  shelf_life = '3-5 days refrigerated',
  storage_tips = 'Keep in a perforated plastic bag in the refrigerator.',
  nutrition = '[{"label": "Calories", "value": 23, "unit": "kcal"}, {"label": "Protein", "value": 2.9, "unit": "g"}, {"label": "Vitamin A", "value": 469, "unit": "µg"}, {"label": "Vitamin K", "value": 483, "unit": "µg"}, {"label": "Folate", "value": 194, "unit": "µg"}]'::jsonb,
  benefits = ARRAY['Immunity booster', 'Excellent for bone health', 'Promotes healthy skin'],
  cooking_tips_list = ARRAY['Sauté with garlic', 'Perfect base for smoothies', 'Add fresh to salads']
WHERE slug = 'fresh-spinach';

UPDATE public.products 
SET 
  origin = 'Mountain Farms, Himachal',
  shelf_life = '1-2 weeks refrigerated',
  storage_tips = 'Remove greens and store in a cool, dry place or refrigerate.',
  nutrition = '[{"label": "Calories", "value": 41, "unit": "kcal"}, {"label": "Carbs", "value": 9.6, "unit": "g"}, {"label": "Vitamin A", "value": 835, "unit": "µg"}, {"label": "Vitamin K", "value": 13.2, "unit": "µg"}, {"label": "Potassium", "value": 320, "unit": "mg"}]'::jsonb,
  benefits = ARRAY['Improves eye health', 'Great for skin', 'Antioxidant rich'],
  cooking_tips_list = ARRAY['Roast with herbs', 'Juice for nutrition', 'Steam lightly to preserve nutrients']
WHERE slug = 'organic-carrots';

-- 2. Add more products to reach a "world-class" selection
IF NOT EXISTS (SELECT 1 FROM public.products WHERE slug = 'alphonso-mangoes-premium') THEN
  INSERT INTO public.products (
    name, slug, category_id, description, price_per_unit, image_url, is_active, is_draft, 
    origin, shelf_life, storage_tips, nutrition, benefits, cooking_tips_list, emoji, stock
  ) VALUES (
    'Alphonso Mangoes', 'alphonso-mangoes-premium', (SELECT id FROM public.categories WHERE slug = 'fruits' LIMIT 1),
    'The king of mangoes, known for its sunshine yellow skin and fiberless saffron pulp.', 450.00,
    'https://images.unsplash.com/photo-1553279768-865429fa0078?q=80&w=800', true, false,
    'Ratnagiri, Maharashtra', '3-5 days', 'Store at room temperature until ripe, then refrigerate.',
    '[{"label": "Calories", "value": 60, "unit": "kcal"}, {"label": "Vitamin C", "value": 36.4, "unit": "mg"}]'::jsonb,
    ARRAY['Immunity booster', 'Rich in Vitamin A'], ARRAY['Eat fresh', 'Milkshakes'], '🥭', 100
  );
END IF;

IF NOT EXISTS (SELECT 1 FROM public.products WHERE slug = 'fresh-broccoli-crowns') THEN
  INSERT INTO public.products (
    name, slug, category_id, description, price_per_unit, image_url, is_active, is_draft, 
    origin, shelf_life, storage_tips, nutrition, benefits, cooking_tips_list, emoji, stock
  ) VALUES (
    'Fresh Broccoli', 'fresh-broccoli-crowns', (SELECT id FROM public.categories WHERE slug = 'vegetables' LIMIT 1),
    'Nutrient-dense green broccoli crowns, harvested daily.', 85.00,
    'https://images.unsplash.com/photo-1459411621453-7b03977f4bfc?q=80&w=800', true, false,
    'Local Farms, Jammu', '5-7 days', 'Keep refrigerated in a sealed bag.',
    '[{"label": "Calories", "value": 34, "unit": "kcal"}, {"label": "Protein", "value": 2.8, "unit": "g"}]'::jsonb,
    ARRAY['High in Vitamin K', 'Cancer-fighting properties'], ARRAY['Steamed', 'Stir-fried'], '🥦', 150
  );
END IF;

-- 3. Update category images if missing
UPDATE public.categories SET hero_image_url = 'https://images.unsplash.com/photo-1610348725531-843dff563e2c?q=80&w=800' WHERE slug = 'vegetables' AND (hero_image_url IS NULL OR hero_image_url = '');
UPDATE public.categories SET hero_image_url = 'https://images.unsplash.com/photo-1619566636858-adb3ef26400b?q=80&w=800' WHERE slug = 'fruits' AND (hero_image_url IS NULL OR hero_image_url = '');
END $$;
