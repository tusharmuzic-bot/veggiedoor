CREATE TABLE public.public_cache_version (
  scope text PRIMARY KEY,
  version bigint NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.public_cache_version TO anon, authenticated;
GRANT ALL ON public.public_cache_version TO service_role;
ALTER TABLE public.public_cache_version ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads cache version" ON public.public_cache_version FOR SELECT TO anon, authenticated USING (true);
INSERT INTO public.public_cache_version(scope) VALUES ('catalog'),('site');

CREATE OR REPLACE FUNCTION public.bump_public_cache_version()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.public_cache_version SET version = version + 1, updated_at = now() WHERE scope = TG_ARGV[0];
  RETURN NULL;
END $$;
REVOKE EXECUTE ON FUNCTION public.bump_public_cache_version() FROM PUBLIC, anon, authenticated;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['products','categories'] LOOP
    EXECUTE format('CREATE TRIGGER bump_cache_%1$s AFTER INSERT OR UPDATE OR DELETE ON public.%1$I FOR EACH STATEMENT EXECUTE FUNCTION public.bump_public_cache_version(''catalog'')', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['homepage_sections','site_content','testimonials','faqs','offers','nav_menus','nav_items','legal_pages','site_settings','announcement_bar'] LOOP
    EXECUTE format('CREATE TRIGGER bump_cache_%1$s AFTER INSERT OR UPDATE OR DELETE ON public.%1$I FOR EACH STATEMENT EXECUTE FUNCTION public.bump_public_cache_version(''site'')', t);
  END LOOP;
END $$;