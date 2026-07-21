
-- Videos table for the CMS-driven video gallery.
CREATE TABLE public.videos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  provider TEXT NOT NULL DEFAULT 'youtube',
  video_id TEXT NOT NULL,
  video_url TEXT,
  thumbnail_url TEXT,
  duration_seconds INTEGER,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  is_published BOOLEAN NOT NULL DEFAULT false,
  published_at TIMESTAMPTZ,
  seo_title TEXT,
  seo_description TEXT,
  og_image_url TEXT,
  upload_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.videos TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.videos TO authenticated;
GRANT ALL ON public.videos TO service_role;

ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;

-- Public sees only published rows.
CREATE POLICY "Anyone views published videos" ON public.videos
  FOR SELECT USING (is_published = true);

-- Admins manage everything (see all rows + full CRUD).
CREATE POLICY "Admins view all videos" ON public.videos
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins insert videos" ON public.videos
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update videos" ON public.videos
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete videos" ON public.videos
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_videos_updated_at BEFORE UPDATE ON public.videos
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX videos_published_order_idx ON public.videos (is_published, display_order);
CREATE INDEX videos_category_idx ON public.videos (category);

-- Seed demo gallery (all YouTube, curated for farming / fresh produce topics).
INSERT INTO public.videos (slug, title, description, category, tags, provider, video_id, thumbnail_url, is_featured, is_published, published_at, upload_date, display_order) VALUES
  ('inside-our-organic-farm', 'Inside Our Organic Farm', 'A short tour of the fields where our leafy greens and heirloom tomatoes grow.', 'Farming', ARRAY['organic','farm','tour'], 'youtube', 'HS4TAWJox9k', 'https://i.ytimg.com/vi/HS4TAWJox9k/hqdefault.jpg', true, true, now(), CURRENT_DATE, 10),
  ('meet-the-farmers', 'Meet the Farmers', 'The families behind every VeggieDoor basket share why they farm the way they do.', 'Farming', ARRAY['farmers','story','community'], 'youtube', 'B1D9Ry5Yr3s', 'https://i.ytimg.com/vi/B1D9Ry5Yr3s/hqdefault.jpg', false, true, now(), CURRENT_DATE, 20),
  ('harvesting-fresh-vegetables', 'Harvesting Fresh Vegetables at Dawn', 'How we pick greens, tomatoes and peppers at peak flavour every morning.', 'Harvesting', ARRAY['harvest','fresh','morning'], 'youtube', 'yF0RRDF2Zpc', 'https://i.ytimg.com/vi/yF0RRDF2Zpc/hqdefault.jpg', true, true, now(), CURRENT_DATE, 30),
  ('seasonal-fruit-harvest', 'Seasonal Fruit Harvest', 'Behind the scenes of our seasonal fruit lineup — mangoes, papayas and more.', 'Harvesting', ARRAY['fruit','seasonal','harvest'], 'youtube', 'K1EW3EG2vBQ', 'https://i.ytimg.com/vi/K1EW3EG2vBQ/hqdefault.jpg', false, true, now(), CURRENT_DATE, 40),
  ('washing-and-packing', 'Washing & Packing With Care', 'Every crate is hand-washed, sorted and packed within hours of harvest.', 'Packing', ARRAY['packing','quality','fresh'], 'youtube', 'QH2-TGUlwu4', 'https://i.ytimg.com/vi/QH2-TGUlwu4/hqdefault.jpg', false, true, now(), CURRENT_DATE, 50),
  ('cold-chain-story', 'Our Cold Chain Story', 'Keeping produce garden-fresh from farm gate to your doorstep.', 'Packing', ARRAY['cold-chain','logistics','freshness'], 'youtube', 'LXb3EKWsInQ', 'https://i.ytimg.com/vi/LXb3EKWsInQ/hqdefault.jpg', false, true, now(), CURRENT_DATE, 60),
  ('a-day-with-a-rider', 'A Day With a VeggieDoor Rider', 'Follow one of our delivery riders on their morning route through the city.', 'Delivery', ARRAY['delivery','rider','city'], 'youtube', 'ScMzIvxBSi4', 'https://i.ytimg.com/vi/ScMzIvxBSi4/hqdefault.jpg', true, true, now(), CURRENT_DATE, 70),
  ('doorstep-in-90-minutes', 'Doorstep in 90 Minutes', 'How our routing gets fresh produce to your kitchen faster than a market run.', 'Delivery', ARRAY['delivery','speed','routes'], 'youtube', 'aqz-KE-bpKQ', 'https://i.ytimg.com/vi/aqz-KE-bpKQ/hqdefault.jpg', false, true, now(), CURRENT_DATE, 80);
