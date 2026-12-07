import { SITE_URL } from "@/lib/seo-head";
import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { CATEGORIES, PRODUCTS } from "@/lib/veggie-data";
import { AREAS } from "@/lib/delivery-areas";

const BASE_URL = SITE_URL;

interface SitemapEntry {
  path: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
  lastmod?: string;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        // Server client — public read only. Opaque sb_ keys must not send Authorization: Bearer.
        const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY ?? "";
        const url = process.env.SUPABASE_URL ?? "";
        const supa =
          url && key
            ? createClient(url, key, {
                auth: { persistSession: false, autoRefreshToken: false },
                global: {
                  fetch: (input, init) => {
                    const h = new Headers(init?.headers);
                    if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
                      h.delete("Authorization");
                    h.set("apikey", key);
                    return fetch(input, { ...init, headers: h });
                  },
                },
              })
            : null;

        // Pull published videos + any per-page SEO overrides. Blog posts and
        // recipes are CMS-only today (no public routes), so they are not listed.
        const [videoRes, seoRes] = supa
          ? await Promise.all([
              supa
                .from("videos" as never)
                .select("slug, updated_at, published_at")
                .eq("is_published", true),
              supa.rpc("get_public_page_seo").then((res) => ({
                data: (res.data ?? []).map((r: { path: string; robots: string | null }) => ({
                  path: r.path,
                  robots: r.robots,
                })),
              })),
            ])
          : [
              {
                data: [] as {
                  slug: string;
                  updated_at: string | null;
                  published_at: string | null;
                }[],
              },
              { data: [] as { path: string; robots: string | null }[] },
            ];

        // Any page marked noindex in the SEO editor is excluded from the sitemap.
        const noindex = new Set(
          (seoRes.data ?? [])
            .filter((r: { path: string; robots: string | null }) =>
              (r.robots ?? "").toLowerCase().includes("noindex"),
            )
            .map((r: { path: string; robots: string | null }) => r.path),
        );

        const entries: SitemapEntry[] = [
          { path: "/", changefreq: "weekly" as const, priority: "1.0" },
          { path: "/shop", changefreq: "daily" as const, priority: "0.9" },
          { path: "/videos", changefreq: "weekly" as const, priority: "0.6" },
          { path: "/about", changefreq: "monthly" as const, priority: "0.5" },
          { path: "/contact", changefreq: "monthly" as const, priority: "0.5" },
          { path: "/careers", changefreq: "monthly" as const, priority: "0.5" },
          { path: "/farms", changefreq: "monthly" as const, priority: "0.5" },
          { path: "/sustainability", changefreq: "monthly" as const, priority: "0.5" },
          { path: "/partner", changefreq: "monthly" as const, priority: "0.4" },
          { path: "/press", changefreq: "monthly" as const, priority: "0.3" },
          { path: "/shipping", changefreq: "yearly" as const, priority: "0.3" },
          { path: "/refund", changefreq: "yearly" as const, priority: "0.3" },
          { path: "/faq", changefreq: "monthly" as const, priority: "0.4" },
          { path: "/help", changefreq: "monthly" as const, priority: "0.4" },
          { path: "/delivery-areas", changefreq: "monthly" as const, priority: "0.4" },
          ...AREAS.map((a) => ({
            path: `/delivery-areas/${a.slug}`,
            changefreq: "monthly" as const,
            priority: "0.6",
          })),
          { path: "/privacy", changefreq: "yearly" as const, priority: "0.3" },
          { path: "/terms", changefreq: "yearly" as const, priority: "0.3" },
          { path: "/cookies", changefreq: "yearly" as const, priority: "0.2" },
          { path: "/accessibility", changefreq: "yearly" as const, priority: "0.2" },
          ...CATEGORIES.map((c) => ({
            path: `/category/${c.slug}`,
            changefreq: "weekly" as const,
            priority: "0.8",
          })),
          ...PRODUCTS.map((p) => ({
            path: `/product/${p.slug}`,
            changefreq: "weekly" as const,
            priority: "0.7",
          })),
          ...(
            (videoRes?.data ?? []) as {
              slug: string;
              updated_at: string | null;
              published_at: string | null;
            }[]
          ).map((v) => ({
            path: `/videos/${v.slug}`,
            changefreq: "monthly" as const,
            priority: "0.6",
            lastmod: v.updated_at ?? v.published_at ?? undefined,
          })),
        ].filter((e) => !noindex.has(e.path));

        const urls = entries.map((e) =>
          [
            `  <url>`,
            `    <loc>${BASE_URL}${e.path}</loc>`,
            e.lastmod
              ? `    <lastmod>${new Date(e.lastmod).toISOString().slice(0, 10)}</lastmod>`
              : null,
            e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
            e.priority ? `    <priority>${e.priority}</priority>` : null,
            `  </url>`,
          ]
            .filter(Boolean)
            .join("\n"),
        );

        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
          ...urls,
          `</urlset>`,
        ].join("\n");

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml",
            // Short s-maxage keeps CDN load low while still surfacing CMS
            // content changes (new products/categories/posts) to crawlers
            // within a minute of publishing.
            "Cache-Control": "public, max-age=60, s-maxage=60, stale-while-revalidate=300",
          },
        });
      },
    },
  },
});
