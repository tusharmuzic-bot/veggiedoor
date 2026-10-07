UPDATE public.products SET image_url = '/src/assets/products/' || CASE
  WHEN image_url LIKE '%865429fa0078%' THEN 'mango-alphonso-ext'
  WHEN image_url LIKE '%598170845058%' THEN 'carrots-ext'
  WHEN image_url LIKE '%568f588f82fb%' THEN 'spinach-ext'
  ELSE 'broccoli-ext' END || '.webp'
WHERE image_url ILIKE '%images.unsplash.com%';

CREATE TABLE public.perf_samples (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  kind text NOT NULL CHECK (kind IN ('visit','query')),
  path text NOT NULL,
  device text,
  ttfb_ms integer,
  fcp_ms integer,
  lcp_ms integer,
  cls numeric(6,4),
  page_kb integer,
  image_kb integer,
  image_count integer,
  duration_ms integer
);
CREATE INDEX idx_perf_samples_created ON public.perf_samples (created_at DESC);
GRANT SELECT ON public.perf_samples TO authenticated;
GRANT ALL ON public.perf_samples TO service_role;
ALTER TABLE public.perf_samples ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read perf samples" ON public.perf_samples FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
ALTER PUBLICATION supabase_realtime ADD TABLE public.perf_samples;