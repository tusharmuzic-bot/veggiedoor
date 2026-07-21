
-- =========================================================================
-- Phase 2: CMS-backed homepage, navigation, footer, and legal pages
-- =========================================================================

-- ---------- helper trigger (exists but ensure available) -------------------
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

-- =========================================================================
-- 1. homepage_sections
-- =========================================================================
CREATE TABLE public.homepage_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  title text,
  subtitle text,
  eyebrow text,
  display_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.homepage_sections TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.homepage_sections TO authenticated;
GRANT ALL ON public.homepage_sections TO service_role;
ALTER TABLE public.homepage_sections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read active sections" ON public.homepage_sections
  FOR SELECT TO anon USING (is_active = true);
CREATE POLICY "Authenticated read all sections" ON public.homepage_sections
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage sections" ON public.homepage_sections
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER trg_homepage_sections_updated BEFORE UPDATE ON public.homepage_sections
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================================
-- 2. site_content (key/value JSONB)
-- =========================================================================
CREATE TABLE public.site_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.site_content TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_content TO authenticated;
GRANT ALL ON public.site_content TO service_role;
ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read site content" ON public.site_content
  FOR SELECT TO anon USING (true);
CREATE POLICY "Authenticated read site content" ON public.site_content
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage site content" ON public.site_content
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER trg_site_content_updated BEFORE UPDATE ON public.site_content
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================================
-- 3. testimonials
-- =========================================================================
CREATE TABLE public.testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  role text,
  city text,
  quote text NOT NULL,
  avatar_url text,
  rating int NOT NULL DEFAULT 5,
  display_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.testimonials TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.testimonials TO authenticated;
GRANT ALL ON public.testimonials TO service_role;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read active testimonials" ON public.testimonials
  FOR SELECT TO anon USING (is_active = true);
CREATE POLICY "Authenticated read all testimonials" ON public.testimonials
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage testimonials" ON public.testimonials
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER trg_testimonials_updated BEFORE UPDATE ON public.testimonials
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================================
-- 4. faqs
-- =========================================================================
CREATE TABLE public.faqs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question text NOT NULL,
  answer text NOT NULL,
  category text NOT NULL DEFAULT 'general',
  display_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.faqs TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.faqs TO authenticated;
GRANT ALL ON public.faqs TO service_role;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read active faqs" ON public.faqs
  FOR SELECT TO anon USING (is_active = true);
CREATE POLICY "Authenticated read all faqs" ON public.faqs
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage faqs" ON public.faqs
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER trg_faqs_updated BEFORE UPDATE ON public.faqs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================================
-- 5. offers (homepage promo cards)
-- =========================================================================
CREATE TABLE public.offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  image_url text,
  cta_label text,
  cta_href text,
  badge text,
  display_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.offers TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.offers TO authenticated;
GRANT ALL ON public.offers TO service_role;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read active offers" ON public.offers
  FOR SELECT TO anon USING (is_active = true);
CREATE POLICY "Authenticated read all offers" ON public.offers
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage offers" ON public.offers
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER trg_offers_updated BEFORE UPDATE ON public.offers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================================
-- 6. nav_menus + nav_items
-- =========================================================================
CREATE TABLE public.nav_menus (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  label text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nav_menus TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nav_menus TO authenticated;
GRANT ALL ON public.nav_menus TO service_role;
ALTER TABLE public.nav_menus ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read nav menus" ON public.nav_menus
  FOR SELECT TO anon USING (true);
CREATE POLICY "Authenticated read nav menus" ON public.nav_menus
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage nav menus" ON public.nav_menus
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER trg_nav_menus_updated BEFORE UPDATE ON public.nav_menus
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.nav_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_id uuid NOT NULL REFERENCES public.nav_menus(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.nav_items(id) ON DELETE CASCADE,
  label text NOT NULL,
  href text NOT NULL,
  icon text,
  display_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  open_in_new_tab boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_nav_items_menu ON public.nav_items(menu_id, display_order);
GRANT SELECT ON public.nav_items TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nav_items TO authenticated;
GRANT ALL ON public.nav_items TO service_role;
ALTER TABLE public.nav_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read active nav items" ON public.nav_items
  FOR SELECT TO anon USING (is_active = true);
CREATE POLICY "Authenticated read all nav items" ON public.nav_items
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage nav items" ON public.nav_items
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER trg_nav_items_updated BEFORE UPDATE ON public.nav_items
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================================
-- 7. legal_pages
-- =========================================================================
CREATE TABLE public.legal_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  eyebrow text,
  summary text,
  body text NOT NULL DEFAULT '',
  seo_title text,
  seo_description text,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.legal_pages TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.legal_pages TO authenticated;
GRANT ALL ON public.legal_pages TO service_role;
ALTER TABLE public.legal_pages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read published legal pages" ON public.legal_pages
  FOR SELECT TO anon USING (is_published = true);
CREATE POLICY "Authenticated read all legal pages" ON public.legal_pages
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage legal pages" ON public.legal_pages
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER trg_legal_pages_updated BEFORE UPDATE ON public.legal_pages
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================================
-- Realtime publication
-- =========================================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.homepage_sections;
ALTER PUBLICATION supabase_realtime ADD TABLE public.site_content;
ALTER PUBLICATION supabase_realtime ADD TABLE public.testimonials;
ALTER PUBLICATION supabase_realtime ADD TABLE public.faqs;
ALTER PUBLICATION supabase_realtime ADD TABLE public.offers;
ALTER PUBLICATION supabase_realtime ADD TABLE public.nav_menus;
ALTER PUBLICATION supabase_realtime ADD TABLE public.nav_items;
ALTER PUBLICATION supabase_realtime ADD TABLE public.legal_pages;

-- =========================================================================
-- SEEDS
-- =========================================================================

-- homepage_sections (order: hero, categories, bestsellers, seasonal, offers, why, testimonials, faq, cta)
INSERT INTO public.homepage_sections (key, eyebrow, title, subtitle, display_order, is_active, config) VALUES
 ('hero', 'Harvested this morning', 'Sourced from the soil, delivered in hours.', 'Farm-fresh vegetables, fruits and herbs — direct from growers in your region. Same-day delivery, honest prices, and an AI nutrition assistant on every product.', 10, true, '{"primary_cta":{"label":"Instant Delivery","href":"/shop"},"secondary_cta":{"label":"Schedule for Later","href":"/shop?mode=scheduled"},"stats":[{"k":"12","v":"Local farms"},{"k":"4h","v":"Avg delivery"},{"k":"4.9★","v":"Customer rating"}]}'::jsonb),
 ('trust_strip', null, null, null, 20, true, '{"items":[{"icon":"Leaf","label":"Farm Fresh","note":"Harvested at dawn"},{"icon":"Truck","label":"Same-Day Delivery","note":"In under 4 hours"},{"icon":"ShieldCheck","label":"Quality Checked","note":"42-point inspection"},{"icon":"Sparkles","label":"AI Nutrition","note":"Guidance on every product"}]}'::jsonb),
 ('featured_categories', 'Shop by category', 'Curated categories', null, 30, true, '{"limit":8}'::jsonb),
 ('bestsellers', 'Today''s harvest', 'Bestsellers this week', null, 40, true, '{"limit":8}'::jsonb),
 ('seasonal', 'At their peak', 'In season right now', null, 50, true, '{"limit":8}'::jsonb),
 ('offers', 'Fresh deals', 'This week''s offers', null, 60, true, '{}'::jsonb),
 ('why', null, null, null, 70, true, '{"items":[{"icon":"ShieldCheck","title":"Certified harvest","body":"Every partner farm passes a 42-point soil and water quality assessment before joining VeggieDoor."},{"icon":"Truck","title":"Cold-chain speed","body":"Temperature-controlled transit locks in nutrition and crispness from field to your kitchen."},{"icon":"Sparkles","title":"AI Nutrition Assistant","body":"Ask anything about calories, vitamins, benefits or recipes — answers scale to the weight you pick."}]}'::jsonb),
 ('testimonials', 'Loved by kitchens', 'Real reviews from real customers.', null, 80, true, '{}'::jsonb),
 ('faq', 'Questions', 'Everything you might ask.', null, 90, true, '{}'::jsonb);

-- site_content
INSERT INTO public.site_content (key, value, description) VALUES
 ('footer', '{"tagline":"Farm-fresh vegetables, fruits and herbs — hand-picked from Jammu growers, delivered the same day, guided by an AI nutrition assistant.","email":"help@veggiedoor.com","partnerships_email":"brandpartnerships@veggiedoor.com","phone":"+91 191 000 0000","phone_href":"tel:+911910000000","region":"Serving Jammu & nearby areas","tagline_bottom":"Made with fresh produce and fresher code in Jammu.","socials":[{"label":"Instagram","href":"https://instagram.com","icon":"Instagram"},{"label":"Twitter","href":"https://twitter.com","icon":"Twitter"},{"label":"Facebook","href":"https://facebook.com","icon":"Facebook"},{"label":"YouTube","href":"https://youtube.com","icon":"Youtube"}]}'::jsonb, 'Footer contact info & socials');

-- testimonials
INSERT INTO public.testimonials (name, city, quote, rating, display_order) VALUES
 ('Anika R.', 'Bengaluru', 'The kale was still cold in the box. I''ve cancelled every other grocery service — VeggieDoor is that good.', 5, 10),
 ('Marcus O.', 'London', 'The AI nutrition assistant is my favorite hidden feature. It answered a diabetes question about tomatoes better than my app.', 5, 20),
 ('Priya S.', 'Mumbai', 'Rainbow carrots so sweet my kids ate them raw. Delivery landed within the exact 20-minute window.', 5, 30);

-- faqs
INSERT INTO public.faqs (question, answer, category, display_order) VALUES
 ('How fresh are your vegetables?', 'Every order is picked from partner farms within 24 hours of delivery — most within 12. Our cold-chain packing keeps produce at optimal temperature the entire way.', 'freshness', 10),
 ('Can I schedule delivery for a specific time?', 'Yes. Pick any 20-minute slot up to two weeks out, from morning to late night — perfect for meal planning or a dinner party.', 'delivery', 20),
 ('What if something isn''t perfect?', 'Our 100% Fresh Guarantee means we refund or replace any item you''re not delighted with — no questions, no receipts needed.', 'guarantee', 30),
 ('Is packaging sustainable?', 'Insulated, plant-based liners and paper cartons. Everything is compostable or curbside recyclable, and we credit you when you return crates.', 'sustainability', 40),
 ('How does the AI nutrition assistant work?', 'On every product page you can ask about calories, vitamins, benefits, cooking tips or health conditions. Answers scale to the weight you select.', 'ai', 50);

-- nav_menus
INSERT INTO public.nav_menus (key, label) VALUES
 ('header', 'Header primary'),
 ('footer_shop', 'Footer — Shop'),
 ('footer_company', 'Footer — Company'),
 ('footer_support', 'Footer — Support'),
 ('mobile', 'Mobile bottom nav');

-- nav_items — header
INSERT INTO public.nav_items (menu_id, label, href, display_order) VALUES
 ((SELECT id FROM public.nav_menus WHERE key='header'), 'Market', '/', 10),
 ((SELECT id FROM public.nav_menus WHERE key='header'), 'Shop', '/shop', 20),
 ((SELECT id FROM public.nav_menus WHERE key='header'), 'Delivery', '/delivery-areas', 30),
 ((SELECT id FROM public.nav_menus WHERE key='header'), 'About', '/about', 40);

-- nav_items — footer_shop
INSERT INTO public.nav_items (menu_id, label, href, display_order) VALUES
 ((SELECT id FROM public.nav_menus WHERE key='footer_shop'), 'Leafy Greens', '/category/leafy', 10),
 ((SELECT id FROM public.nav_menus WHERE key='footer_shop'), 'Root Crops', '/category/root', 20),
 ((SELECT id FROM public.nav_menus WHERE key='footer_shop'), 'Seasonal', '/category/seasonal', 30),
 ((SELECT id FROM public.nav_menus WHERE key='footer_shop'), 'Organic', '/category/organic', 40),
 ((SELECT id FROM public.nav_menus WHERE key='footer_shop'), 'Exotic', '/category/exotic', 50),
 ((SELECT id FROM public.nav_menus WHERE key='footer_shop'), 'Herbs', '/category/herbs', 60);

-- nav_items — footer_company
INSERT INTO public.nav_items (menu_id, label, href, display_order) VALUES
 ((SELECT id FROM public.nav_menus WHERE key='footer_company'), 'About Us', '/about', 10),
 ((SELECT id FROM public.nav_menus WHERE key='footer_company'), 'Our Farms', '/farms', 20),
 ((SELECT id FROM public.nav_menus WHERE key='footer_company'), 'Sustainability', '/sustainability', 30),
 ((SELECT id FROM public.nav_menus WHERE key='footer_company'), 'Careers', '/careers', 40),
 ((SELECT id FROM public.nav_menus WHERE key='footer_company'), 'Contact', '/contact', 50);

-- nav_items — footer_support
INSERT INTO public.nav_items (menu_id, label, href, display_order) VALUES
 ((SELECT id FROM public.nav_menus WHERE key='footer_support'), 'Help Center', '/help', 10),
 ((SELECT id FROM public.nav_menus WHERE key='footer_support'), 'Delivery Areas', '/delivery-areas', 20),
 ((SELECT id FROM public.nav_menus WHERE key='footer_support'), 'Track Order', '/track', 30),
 ((SELECT id FROM public.nav_menus WHERE key='footer_support'), 'Privacy Policy', '/privacy', 40),
 ((SELECT id FROM public.nav_menus WHERE key='footer_support'), 'Terms of Service', '/terms', 50);

-- nav_items — mobile
INSERT INTO public.nav_items (menu_id, label, href, icon, display_order) VALUES
 ((SELECT id FROM public.nav_menus WHERE key='mobile'), 'Home', '/', 'Home', 10),
 ((SELECT id FROM public.nav_menus WHERE key='mobile'), 'Shop', '/shop', 'Store', 20),
 ((SELECT id FROM public.nav_menus WHERE key='mobile'), 'Cart', '/cart', 'ShoppingBasket', 30),
 ((SELECT id FROM public.nav_menus WHERE key='mobile'), 'Account', '/account', 'User', 40);

-- legal_pages
INSERT INTO public.legal_pages (slug, title, eyebrow, summary, body, seo_title, seo_description) VALUES
 ('privacy', 'Privacy Policy', 'Legal', 'How we collect, use and protect your data.',
  E'We collect only what we need to deliver your order and improve VeggieDoor: your name, address, phone, email, and order history. We never sell your data.\n\nPayments are processed by Razorpay — we never see your card number. Analytics are anonymised and used only to keep the site fast.\n\nYou can request an export or deletion of your data at any time by emailing help@veggiedoor.com.',
  'Privacy Policy — VeggieDoor', 'How VeggieDoor collects, uses and protects your personal data.'),
 ('terms', 'Terms of Service', 'Legal', 'The agreement between you and VeggieDoor.',
  E'By using VeggieDoor you agree to our fair-use terms: accurate delivery information, valid payment, and respectful treatment of our delivery partners.\n\nWe reserve the right to refuse service in cases of fraud or abuse. Prices are in INR and inclusive of applicable taxes unless stated.\n\nDisputes are handled first by our support team; unresolved matters fall under the jurisdiction of Jammu, India.',
  'Terms of Service — VeggieDoor', 'The terms that govern your use of VeggieDoor.'),
 ('refund', 'Refund & Returns', 'Support', '100% Fresh Guarantee — no questions asked.',
  E'If any item arrives less than perfect, tap "Report an issue" on the order or reply to your delivery SMS within 24 hours. We refund or replace immediately — no photos or paperwork required.\n\nRefunds land back on the original payment method within 3–5 business days.',
  'Refund & Returns — VeggieDoor', 'Our 100% Fresh Guarantee: refund or replace any imperfect item, no questions asked.'),
 ('shipping', 'Shipping & Delivery', 'Support', 'Same-day windows across Jammu and nearby areas.',
  E'We deliver same-day across Jammu city and select adjoining areas. Instant delivery lands within 4 hours; scheduled slots let you pick any 20-minute window up to 14 days out.\n\nFree delivery over ₹499. Below that, a flat ₹29 rider fee applies.',
  'Shipping & Delivery — VeggieDoor', 'Same-day and scheduled delivery windows across Jammu.'),
 ('cookies', 'Cookie Policy', 'Legal', 'Small files, clearly explained.',
  E'We use essential cookies (login, cart), preference cookies (theme, saved address), and analytics cookies (page views, performance). We do not use third-party advertising cookies.\n\nYou can clear cookies from your browser at any time. Signing out removes the auth session cookie.',
  'Cookie Policy — VeggieDoor', 'The cookies VeggieDoor uses and how to control them.'),
 ('accessibility', 'Accessibility', 'Commitment', 'A grocery run should not require a mouse or perfect vision.',
  E'We target WCAG 2.2 AA across the site — semantic HTML, visible focus rings, keyboard traps eliminated, aria-live regions for cart updates, colour contrast ≥ 4.5:1, and honouring prefers-reduced-motion.\n\nFound an accessibility issue? Email help@veggiedoor.com with "A11y" in the subject and we''ll respond within 3 business days.',
  'Accessibility — VeggieDoor', 'VeggieDoor''s commitment to WCAG 2.2 AA accessibility.');
