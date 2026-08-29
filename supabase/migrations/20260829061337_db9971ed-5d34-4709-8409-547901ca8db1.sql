-- 1. Merge duplicate categories -------------------------------------------
UPDATE public.products p SET category_id = (SELECT id FROM public.categories WHERE slug='leafy')
  WHERE category_id = (SELECT id FROM public.categories WHERE slug='leafy-greens');
UPDATE public.products p SET category_id = (SELECT id FROM public.categories WHERE slug='root')
  WHERE category_id = (SELECT id FROM public.categories WHERE slug='root-vegetables');
UPDATE public.products p SET category_id = (SELECT id FROM public.categories WHERE slug='fruits')
  WHERE category_id = (SELECT id FROM public.categories WHERE slug='seasonal-fruits');
UPDATE public.products p SET category_id = (SELECT id FROM public.categories WHERE slug='herbs')
  WHERE category_id = (SELECT id FROM public.categories WHERE slug='exotic-herbs');

UPDATE public.categories SET is_active = false, updated_at = now()
  WHERE slug IN ('leafy-greens','root-vegetables','seasonal-fruits','exotic-herbs');

-- 2. Retire duplicate / low-quality product records (kept for order history)
UPDATE public.products SET is_active = false, updated_at = now()
  WHERE slug IN ('alphonso-mangoes-premium','fresh-spinach','organic-spinach','farm-carrots',
                 'organic-carrots','red-carrots','kashmiri-apples','fresh-broccoli-crowns');

-- 3. Category images + new categories --------------------------------------
UPDATE public.categories SET hero_image_url='/src/assets/categories/leafy.jpg' WHERE slug='leafy';
UPDATE public.categories SET hero_image_url='/src/assets/categories/root.jpg' WHERE slug='root';
UPDATE public.categories SET hero_image_url='/src/assets/categories/seasonal.jpg' WHERE slug='seasonal';
UPDATE public.categories SET hero_image_url='/src/assets/categories/organic.jpg' WHERE slug='organic';
UPDATE public.categories SET hero_image_url='/src/assets/categories/exotic.jpg' WHERE slug='exotic';
UPDATE public.categories SET hero_image_url='/src/assets/categories/fruits.jpg' WHERE slug='fruits';
UPDATE public.categories SET hero_image_url='/src/assets/categories/herbs.jpg' WHERE slug='herbs';
UPDATE public.categories SET hero_image_url='/src/assets/categories/essentials.jpg' WHERE slug='essentials';

INSERT INTO public.categories (slug, name, short_description, description, hero_image_url, emoji, gradient, sort_order, is_active, is_draft, published_at)
VALUES
 ('onions-garlic','Onions & Garlic','Everyday aromatics','Onions, garlic, ginger and alliums that start every Indian kitchen.','/src/assets/categories/onions-garlic.jpg','🧅','from-amber-100 to-rose-100',8,true,false,now()),
 ('tomatoes','Tomatoes','Vine-ripened daily','Desi, hybrid and cherry tomatoes picked at peak ripeness.','/src/assets/categories/tomatoes.jpg','🍅','from-red-100 to-orange-100',9,true,false,now()),
 ('peppers','Capsicum & Chillies','Colour and heat','Bell peppers and fresh chillies for curries, salads and tempering.','/src/assets/categories/peppers.jpg','🌶️','from-lime-100 to-red-100',10,true,false,now()),
 ('gourds','Gourds & Squash','Light everyday cooking','Bottle, bitter, ridge, ash and pointed gourds plus pumpkin and zucchini.','/src/assets/categories/gourds.jpg','🥒','from-emerald-100 to-teal-100',11,true,false,now()),
 ('beans-peas','Beans & Peas','Pods and legumes','Green peas, french beans and cluster beans, hand-picked each morning.','/src/assets/categories/beans-peas.jpg','🫛','from-green-100 to-lime-100',12,true,false,now()),
 ('brassicas','Cauliflower & Cabbage','Crunchy heads','Cauliflower, cabbage, red cabbage and broccoli from the hills.','/src/assets/categories/brassicas.jpg','🥦','from-emerald-100 to-slate-100',13,true,false,now())
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  hero_image_url = EXCLUDED.hero_image_url,
  emoji = EXCLUDED.emoji,
  is_active = true,
  is_draft = false,
  updated_at = now();

-- 4. Seed the expanded vegetable catalogue ---------------------------------
WITH seed(slug, name, cat, tagline, descr, img, emoji, ppk, unit_kind, tags, organic, featured, seasonal) AS (
  VALUES
  ('tomato','Desi Tomatoes','tomatoes','Vine-ripened, tangy and juicy','Locally grown desi tomatoes picked at peak ripeness — perfect for curries, chutneys and salads.','/src/assets/products/tomato.jpg','🍅',48,'kg',ARRAY['tomato','tamatar','desi tomato'],false,true,false),
  ('cherry-tomato','Cherry Tomatoes','tomatoes','Sweet bite-size tomatoes','Plump cherry tomatoes on the vine, naturally sweet and ideal for salads and pastas.','/src/assets/products/cherry-tomato.jpg','🍅',180,'kg',ARRAY['cherry tomato','salad tomato'],false,false,false),
  ('potato','Fresh Potatoes','root','All-purpose everyday potato','Firm, thin-skinned potatoes that hold shape in curries and crisp beautifully when fried.','/src/assets/products/potato.jpg','🥔',32,'kg',ARRAY['potato','aloo','batata'],false,true,false),
  ('sweet-potato','Sweet Potato','root','Naturally sweet and creamy','Orange-fleshed sweet potatoes, great roasted, mashed or for fasting recipes.','/src/assets/products/sweet-potato.jpg','🍠',70,'kg',ARRAY['sweet potato','shakarkandi'],false,false,true),
  ('carrot','Fresh Carrots','root','Crisp and sweet','Bright orange carrots harvested young for maximum sweetness and crunch.','/src/assets/products/carrot.jpg','🥕',58,'kg',ARRAY['carrot','gajar'],false,true,false),
  ('turnip','White Turnips','root','Mild and tender','Tender white turnips with a mild peppery sweetness, ideal for winter sabzi.','/src/assets/products/turnip.jpg','🥔',44,'kg',ARRAY['turnip','shalgam'],false,false,true),
  ('onion','Onions','onions-garlic','The everyday base','Firm, tight-skinned onions with balanced sharpness — the base of every masala.','/src/assets/products/onion.jpg','🧅',38,'kg',ARRAY['onion','pyaz','pyaaz'],false,true,false),
  ('spring-onion','Spring Onions','onions-garlic','Crisp green stalks','Fresh spring onions with crisp white bulbs and vivid green tops.','/src/assets/products/spring-onion.jpg','🧅',40,'bunch',ARRAY['spring onion','scallion','hara pyaz'],false,false,false),
  ('leek','Leeks','onions-garlic','Mild and silky','Tender leeks with a delicate onion sweetness, lovely in soups and gratins.','/src/assets/products/leek.jpg','🧅',120,'piece',ARRAY['leek'],false,false,false),
  ('green-capsicum','Green Capsicum','peppers','Crunchy and aromatic','Thick-walled green capsicum with a clean, grassy crunch.','/src/assets/products/green-capsicum.jpg','🫑',80,'kg',ARRAY['capsicum','bell pepper','shimla mirch'],false,true,false),
  ('colored-capsicum','Red & Yellow Bell Peppers','peppers','Sweet coloured peppers','Sun-ripened red and yellow bell peppers, sweeter than green and full of colour.','/src/assets/products/colored-capsicum.jpg','🫑',220,'kg',ARRAY['bell pepper','capsicum','red pepper','yellow pepper'],false,false,false),
  ('green-chilli','Green Chillies','peppers','Fresh everyday heat','Slender green chillies with bright, clean heat for tempering and chutneys.','/src/assets/products/green-chilli.jpg','🌶️',90,'kg',ARRAY['green chilli','hari mirch','chili'],false,false,false),
  ('okra','Lady Finger (Okra)','seasonal','Tender young pods','Hand-picked tender okra that snaps cleanly — no stringiness, no over-mature pods.','/src/assets/products/okra.jpg','🫛',60,'kg',ARRAY['okra','lady finger','bhindi'],false,true,true),
  ('brinjal','Brinjal (Eggplant)','seasonal','Glossy and firm','Deep purple brinjal with tight, glossy skin and few seeds.','/src/assets/products/brinjal.jpg','🍆',52,'kg',ARRAY['brinjal','eggplant','aubergine','baingan'],false,false,false),
  ('bottle-gourd','Bottle Gourd','gourds','Light and cooling','Tender bottle gourd with soft seeds — light, cooling and quick to cook.','/src/assets/products/bottle-gourd.jpg','🥒',36,'kg',ARRAY['bottle gourd','lauki','ghiya','doodhi'],false,false,false),
  ('bitter-gourd','Bitter Gourd','gourds','Sharp and medicinal','Firm bitter gourd with deep ridges, prized for its clean bitterness.','/src/assets/products/bitter-gourd.jpg','🥒',68,'kg',ARRAY['bitter gourd','karela'],false,false,false),
  ('ridge-gourd','Ridge Gourd','gourds','Soft and mild','Young ridge gourd with tender flesh, perfect for everyday dal and sabzi.','/src/assets/products/ridge-gourd.jpg','🥒',54,'kg',ARRAY['ridge gourd','turai','tori'],false,false,false),
  ('snake-gourd','Snake Gourd','gourds','Long and tender','Slim snake gourd with mild flesh, popular in South Indian kootu and poriyal.','/src/assets/products/snake-gourd.jpg','🥒',50,'kg',ARRAY['snake gourd','chichinda','padwal'],false,false,false),
  ('ash-gourd','Ash Gourd','gourds','Cooling winter melon','Mature ash gourd with dense white flesh — for petha, sambar and juices.','/src/assets/products/ash-gourd.jpg','🥒',42,'kg',ARRAY['ash gourd','petha','winter melon'],false,false,true),
  ('pointed-gourd','Pointed Gourd (Parwal)','gourds','Tender striped pods','Small, tender parwal with soft seeds and a delicate flavour.','/src/assets/products/pointed-gourd.jpg','🥒',88,'kg',ARRAY['pointed gourd','parwal','parval'],false,false,true),
  ('ivy-gourd','Ivy Gourd (Tindora)','gourds','Crisp little gourds','Crisp, young tindora that stays firm when stir-fried.','/src/assets/products/ivy-gourd.jpg','🥒',72,'kg',ARRAY['ivy gourd','tindora','tendli','kundru'],false,false,false),
  ('pumpkin','Pumpkin','gourds','Sweet golden flesh','Field-ripened pumpkin with sweet, dense orange flesh.','/src/assets/products/pumpkin.jpg','🎃',34,'kg',ARRAY['pumpkin','kaddu','sitaphal'],false,false,true),
  ('zucchini','Zucchini','exotic','Tender courgette','Glossy green zucchini, tender enough to eat raw in salads.','/src/assets/products/zucchini.jpg','🥒',140,'kg',ARRAY['zucchini','courgette'],false,false,false),
  ('green-peas','Green Peas','beans-peas','Sweet winter peas','Freshly picked pea pods bursting with sweet, tender peas.','/src/assets/products/green-peas.jpg','🫛',95,'kg',ARRAY['green peas','matar','peas'],false,true,true),
  ('french-beans','French Beans','beans-peas','Snap-fresh pods','Slim, stringless french beans that snap cleanly — a sure sign of freshness.','/src/assets/products/french-beans.jpg','🫛',85,'kg',ARRAY['french beans','green beans','fansi','beans'],false,false,false),
  ('cluster-beans','Cluster Beans (Guar)','beans-peas','Firm and nutty','Tender cluster beans with a mild nutty bite, great with potatoes.','/src/assets/products/cluster-beans.jpg','🫛',78,'kg',ARRAY['cluster beans','guar','gavar'],false,false,false),
  ('cabbage','Green Cabbage','brassicas','Tight and crunchy','Dense, tightly packed cabbage heads with sweet, crunchy leaves.','/src/assets/products/cabbage.jpg','🥬',38,'kg',ARRAY['cabbage','patta gobhi'],false,false,false),
  ('red-cabbage','Red Cabbage','brassicas','Vivid purple crunch','Deep purple cabbage with a peppery crunch — beautiful in slaws.','/src/assets/products/red-cabbage.jpg','🥬',110,'kg',ARRAY['red cabbage','purple cabbage'],false,false,false),
  ('broccoli','Green Broccoli','brassicas','Tight green crowns','Hill-grown broccoli with tight, deep-green crowns and tender stalks.','/src/assets/products/broccoli.jpg','🥦',160,'kg',ARRAY['broccoli'],false,true,false),
  ('cauliflower','Cauliflower','brassicas','Snow-white heads','Compact, snow-white cauliflower with crisp curds and fresh green leaves.','/src/assets/products/organic-cauliflower.jpg','🥦',48,'kg',ARRAY['cauliflower','phool gobhi','gobi'],false,false,false),
  ('coriander','Fresh Coriander','herbs','Fragrant daily herb','Bright, fragrant coriander bunches with tender stems.','/src/assets/products/coriander.jpg','🌿',20,'bunch',ARRAY['coriander','cilantro','dhania','hara dhania'],false,true,false),
  ('fenugreek-leaves','Fenugreek Leaves (Methi)','leafy','Aromatic and slightly bitter','Young methi leaves with a warm, aromatic bitterness.','/src/assets/products/fenugreek.jpg','🌿',30,'bunch',ARRAY['fenugreek','methi','methi leaves'],false,false,true),
  ('curry-leaves','Curry Leaves','herbs','Essential tempering herb','Glossy fresh curry leaf sprigs, picked the same morning.','/src/assets/products/curry-leaves.jpg','🌿',25,'bunch',ARRAY['curry leaves','kadi patta','curry patta'],false,false,false),
  ('celery','Celery','exotic','Crisp aromatic stalks','Crisp celery stalks with leafy tops — for soups, salads and juices.','/src/assets/products/celery.jpg','🌿',150,'bunch',ARRAY['celery'],false,false,false),
  ('mushroom','Button Mushrooms','exotic','Fresh and firm','Cultivated white button mushrooms, firm-capped and clean.','/src/assets/products/mushroom.jpg','🍄',280,'kg',ARRAY['mushroom','button mushroom','khumb'],false,true,false),
  ('drumstick','Drumsticks (Moringa)','seasonal','Long tender pods','Tender moringa pods for sambar and drumstick curry.','/src/assets/products/drumstick.jpg','🌿',90,'kg',ARRAY['drumstick','moringa','sahjan','saijan'],false,false,true),
  ('raw-banana','Raw Banana','seasonal','Firm green plantain','Firm raw bananas, perfect for kofta, chips and fasting recipes.','/src/assets/products/raw-banana.jpg','🍌',56,'kg',ARRAY['raw banana','plantain','kachcha kela'],false,false,false)
)
INSERT INTO public.products (
  slug, name, category_id, description, short_description, tagline, image_url, emoji,
  price_per_unit, mrp, discount_price, unit, unit_label, base_weight_grams, weights,
  pricing_mode, price_per_kg, price_per_gram, price_per_unit_each,
  min_qty_g, max_qty_g, default_qty_g, step_g, weight_variants, allow_custom_qty,
  stock, min_order, sku, tags, origin, shelf_life, storage_tips,
  is_organic, is_active, is_draft, is_featured, is_bestseller, is_seasonal,
  seo_title, seo_description, rating, reviews_count, published_at
)
SELECT
  s.slug,
  s.name,
  c.id,
  s.descr,
  s.tagline,
  s.tagline,
  s.img,
  s.emoji,
  CASE WHEN s.unit_kind='kg' THEN ROUND(s.ppk/2.0, 2) ELSE s.ppk END,
  CASE WHEN s.unit_kind='kg' THEN ROUND(s.ppk/2.0 * 1.18, 2) ELSE ROUND(s.ppk*1.18, 2) END,
  NULL,
  CASE WHEN s.unit_kind='kg' THEN 'kg' ELSE s.unit_kind END,
  CASE WHEN s.unit_kind='kg' THEN NULL ELSE s.unit_kind END,
  CASE WHEN s.unit_kind='kg' THEN 500 ELSE 250 END,
  CASE WHEN s.unit_kind='kg' THEN ARRAY[250,500,1000,2000] ELSE ARRAY[]::integer[] END,
  CASE WHEN s.unit_kind='kg' THEN 'variants' ELSE 'per_unit' END,
  CASE WHEN s.unit_kind='kg' THEN s.ppk ELSE NULL END,
  CASE WHEN s.unit_kind='kg' THEN ROUND(s.ppk/1000.0, 4) ELSE NULL END,
  CASE WHEN s.unit_kind='kg' THEN NULL ELSE s.ppk END,
  CASE WHEN s.unit_kind='kg' THEN 250 ELSE 1 END,
  CASE WHEN s.unit_kind='kg' THEN 5000 ELSE 10 END,
  CASE WHEN s.unit_kind='kg' THEN 500 ELSE 1 END,
  CASE WHEN s.unit_kind='kg' THEN 250 ELSE 1 END,
  CASE WHEN s.unit_kind='kg' THEN jsonb_build_array(
      jsonb_build_object('grams',250,'price',ROUND(s.ppk/4.0,2),'label','250 g'),
      jsonb_build_object('grams',500,'price',ROUND(s.ppk/2.0,2),'label','500 g'),
      jsonb_build_object('grams',1000,'price',ROUND(s.ppk,2),'label','1 kg'),
      jsonb_build_object('grams',2000,'price',ROUND(s.ppk*1.9,2),'label','2 kg'))
    ELSE '[]'::jsonb END,
  CASE WHEN s.unit_kind='kg' THEN true ELSE false END,
  120,
  1,
  'VD-' || upper(left(md5(s.slug), 6)),
  s.tags,
  'Jammu & nearby farms',
  '3-5 days refrigerated',
  'Store in the vegetable drawer; keep herbs wrapped in a damp cloth.',
  s.organic,
  true, false,
  s.featured, s.featured, s.seasonal,
  s.name || ' — Fresh Online Delivery | VeggieDoor',
  'Order ' || s.name || ' online from VeggieDoor. ' || s.tagline || '. Farm-fresh, cleaned and delivered to your door.',
  4.6, 0, now()
FROM seed s
JOIN public.categories c ON c.slug = s.cat
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  category_id = EXCLUDED.category_id,
  description = EXCLUDED.description,
  short_description = EXCLUDED.short_description,
  image_url = EXCLUDED.image_url,
  tags = EXCLUDED.tags,
  is_active = true,
  is_draft = false,
  updated_at = now();

-- 5. Tidy legacy units on the original records
UPDATE public.products SET unit='kg' WHERE unit IN ('1kg','g','250g');
UPDATE public.products SET unit='pack' WHERE unit IN ('3 fruits','2 fruits','2 heads','4 bulbs','3 cobs');
