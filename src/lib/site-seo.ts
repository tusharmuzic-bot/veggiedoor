import { supabase } from "@/integrations/supabase/client";

export type Redirect = { from_path: string; to_path: string; status_code: number };
export type PageSeo = {
  path: string; title: string | null; description: string | null;
  og_title: string | null; og_description: string | null; og_image_url: string | null;
  twitter_card: string | null; canonical_url: string | null; robots: string | null;
  schema_json: unknown;
};

let redirectCache: Redirect[] | null = null;
let seoCache: PageSeo[] | null = null;
let inflight: Promise<void> | null = null;

/** Load redirects + page SEO once per session and cache in memory. */
export async function loadSiteSeo(): Promise<void> {
  if (redirectCache && seoCache) return;
  if (inflight) return inflight;
  inflight = (async () => {
    const [r, s] = await Promise.all([
      supabase.from("redirects" as never).select("from_path, to_path, status_code").eq("is_active", true),
      supabase.from("page_seo" as never).select("*"),
    ]);
    redirectCache = ((r.data ?? []) as unknown) as Redirect[];
    seoCache = ((s.data ?? []) as unknown) as PageSeo[];
  })().finally(() => { inflight = null; });
  return inflight;
}

export function findRedirect(pathname: string): Redirect | null {
  if (!redirectCache) return null;
  return redirectCache.find(r => r.from_path === pathname) ?? null;
}

export function findPageSeo(pathname: string): PageSeo | null {
  if (!seoCache) return null;
  return seoCache.find(s => s.path === pathname) ?? null;
}

/** Clear the cache so admins see edits immediately. Exposed on window for the SEO editor. */
export function invalidateSiteSeo() { redirectCache = null; seoCache = null; }

if (typeof window !== "undefined") {
  (window as unknown as { __veggiedoorInvalidateSeo?: () => void }).__veggiedoorInvalidateSeo = invalidateSiteSeo;
}