import { supabase } from "@/integrations/supabase/client";

export type Redirect = { from_path: string; to_path: string; status_code: number };
export type PageSeo = {
  path: string; title: string | null; description: string | null;
  og_title: string | null; og_description: string | null; og_image_url: string | null;
  twitter_card: string | null; canonical_url: string | null; robots: string | null;
  schema_json: unknown;
  // Draft fields — visible only in preview mode when the current user is an admin.
  has_draft?: boolean;
  draft_title?: string | null;
  draft_description?: string | null;
  draft_og_title?: string | null;
  draft_og_description?: string | null;
  draft_og_image_url?: string | null;
  draft_twitter_card?: string | null;
  draft_canonical_url?: string | null;
  draft_robots?: string | null;
  draft_schema_json?: unknown;
};

/** Return a copy where draft_* values override published fields. */
export function applyDraft(seo: PageSeo): PageSeo {
  if (!seo.has_draft) return seo;
  return {
    ...seo,
    title: seo.draft_title ?? seo.title,
    description: seo.draft_description ?? seo.description,
    og_title: seo.draft_og_title ?? seo.og_title,
    og_description: seo.draft_og_description ?? seo.og_description,
    og_image_url: seo.draft_og_image_url ?? seo.og_image_url,
    twitter_card: seo.draft_twitter_card ?? seo.twitter_card,
    canonical_url: seo.draft_canonical_url ?? seo.canonical_url,
    robots: seo.draft_robots ?? seo.robots,
    schema_json: seo.draft_schema_json ?? seo.schema_json,
  };
}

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
      supabase.from("page_seo" as never).select(
        "path, title, description, og_title, og_description, og_image_url, twitter_card, canonical_url, robots, schema_json"
      ),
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