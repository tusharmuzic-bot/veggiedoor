// Google Search Console server functions. Routed through the Lovable
// connector gateway using the workspace's `google_search_console`
// connection. Every function is admin-gated — Search Console is a
// workspace-owned integration, not per-user.
//
// Endpoints used:
//   GET  /webmasters/v3/sites                              → list verified properties
//   GET  /webmasters/v3/sites/{siteUrl}/sitemaps           → list submitted sitemaps
//   PUT  /webmasters/v3/sites/{siteUrl}/sitemaps/{feed}    → (re)submit a sitemap
//   POST /v1/urlInspection/index:inspect                    → indexing state
//
// siteUrl values MUST come from /sites — never construct one from the
// app's own domain. Path segments (siteUrl, feedpath) are URL-encoded.
import { createServerFn } from "@tanstack/react-start";
import { requireAdmin } from "@/integrations/supabase/admin-auth-middleware";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_search_console";

function creds() {
  const lovableKey = process.env.LOVABLE_API_KEY;
  const gscKey = process.env.GOOGLE_SEARCH_CONSOLE_API_KEY;
  if (!lovableKey || !gscKey) {
    throw new Error("Google Search Console connection is not linked to this project.");
  }
  return { lovableKey, gscKey };
}

async function gscFetch(path: string, init: RequestInit = {}) {
  const { lovableKey, gscKey } = creds();
  const res = await fetch(`${GATEWAY_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": gscKey,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers ?? {}),
    },
  });
  const text = await res.text();
  if (!res.ok) {
    console.error(`[gsc] ${init.method ?? "GET"} ${path} → ${res.status} ${text.slice(0, 400)}`);
    throw new Error(`Search Console request failed (${res.status}): ${text.slice(0, 200)}`);
  }
  return text ? JSON.parse(text) : {};
}

export type GscSite = {
  siteUrl: string;
  permissionLevel: string;
};

export type GscSitemap = {
  path: string;
  lastSubmitted?: string;
  isPending?: boolean;
  isSitemapsIndex?: boolean;
  lastDownloaded?: string;
  warnings?: string;
  errors?: string;
  contents?: Array<{ type?: string; submitted?: string; indexed?: string }>;
};

/** List verified Search Console properties for the connected account. */
export const listSearchConsoleSites = createServerFn({ method: "GET" })
  .middleware([requireAdmin])
  .handler(async (): Promise<{ sites: GscSite[] }> => {
    const body = (await gscFetch("/webmasters/v3/sites")) as { siteEntry?: GscSite[] };
    return { sites: body.siteEntry ?? [] };
  });

/** List sitemaps submitted for a specific verified property. */
export const listSearchConsoleSitemaps = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((input: { siteUrl: string }) => {
    if (!input?.siteUrl || typeof input.siteUrl !== "string") throw new Error("siteUrl required");
    return input;
  })
  .handler(async ({ data }): Promise<{ sitemaps: GscSitemap[] }> => {
    const body = (await gscFetch(
      `/webmasters/v3/sites/${encodeURIComponent(data.siteUrl)}/sitemaps`,
    )) as { sitemap?: GscSitemap[] };
    return { sitemaps: body.sitemap ?? [] };
  });

/** Submit (or resubmit) a sitemap for indexing under the given property. */
export const submitSearchConsoleSitemap = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((input: { siteUrl: string; feedpath: string }) => {
    if (!input?.siteUrl || !input?.feedpath) throw new Error("siteUrl and feedpath required");
    if (!/^https?:\/\//i.test(input.feedpath)) throw new Error("feedpath must be an absolute URL");
    return input;
  })
  .handler(async ({ data }) => {
    await gscFetch(
      `/webmasters/v3/sites/${encodeURIComponent(data.siteUrl)}/sitemaps/${encodeURIComponent(data.feedpath)}`,
      { method: "PUT" },
    );
    return { ok: true, submittedAt: new Date().toISOString() };
  });

/** Inspect a URL to see its current indexing status. */
export const inspectSearchConsoleUrl = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((input: { siteUrl: string; inspectionUrl: string }) => {
    if (!input?.siteUrl || !input?.inspectionUrl)
      throw new Error("siteUrl and inspectionUrl required");
    return input;
  })
  .handler(async ({ data }) => {
    const body = await gscFetch("/v1/urlInspection/index:inspect", {
      method: "POST",
      body: JSON.stringify({ inspectionUrl: data.inspectionUrl, siteUrl: data.siteUrl }),
    });
    return body as {
      inspectionResult?: {
        indexStatusResult?: {
          verdict?: string;
          coverageState?: string;
          lastCrawlTime?: string;
          googleCanonical?: string;
          userCanonical?: string;
        };
      };
    };
  });
