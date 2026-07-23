DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='announcement_bar') THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.announcement_bar';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='coupons') THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.coupons';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='videos') THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.videos';
  END IF;
END $$;

ALTER TABLE public.announcement_bar REPLICA IDENTITY FULL;
ALTER TABLE public.coupons REPLICA IDENTITY FULL;
ALTER TABLE public.videos REPLICA IDENTITY FULL;
ALTER TABLE public.products REPLICA IDENTITY FULL;
ALTER TABLE public.categories REPLICA IDENTITY FULL;
ALTER TABLE public.homepage_sections REPLICA IDENTITY FULL;
ALTER TABLE public.site_content REPLICA IDENTITY FULL;
ALTER TABLE public.nav_items REPLICA IDENTITY FULL;
ALTER TABLE public.nav_menus REPLICA IDENTITY FULL;
ALTER TABLE public.testimonials REPLICA IDENTITY FULL;
ALTER TABLE public.faqs REPLICA IDENTITY FULL;
ALTER TABLE public.offers REPLICA IDENTITY FULL;
ALTER TABLE public.legal_pages REPLICA IDENTITY FULL;
ALTER TABLE public.blog_posts REPLICA IDENTITY FULL;
ALTER TABLE public.recipes REPLICA IDENTITY FULL;
ALTER TABLE public.media_files REPLICA IDENTITY FULL;
ALTER TABLE public.page_seo REPLICA IDENTITY FULL;
ALTER TABLE public.site_settings REPLICA IDENTITY FULL;
ALTER TABLE public.redirects REPLICA IDENTITY FULL;