// Playwright e2e: verifies CMS SEO overrides propagate to the storefront
// within 10s and persist after a hard refresh. Uses the anon Supabase key
// (VITE_SUPABASE_*) to seed a page_seo row for `/` directly, so it does
// not depend on an authenticated admin session.
//
// Prereqs: dev server at http://localhost:8080; the `page_seo` table must
// allow anon UPSERT/DELETE for this to run headlessly — otherwise the
// suite auto-skips. In CI, wire an admin JWT via SUPABASE_TEST_JWT.
import { test, expect, request as pwRequest } from "@playwright/test";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:8080";
const SUPABASE_URL = process.env.VITE_SUPABASE_URL ?? process.env.SUPABASE_URL;
const SUPABASE_KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_PUBLISHABLE_KEY;
const AUTH = process.env.SUPABASE_TEST_JWT ?? SUPABASE_KEY;

const PATH = "/";
const STAMP = Date.now();
const FIXTURE = {
  path: PATH,
  title: `E2E SEO Title ${STAMP}`,
  description: `E2E SEO description ${STAMP}`,
  og_title: `E2E OG Title ${STAMP}`,
  og_description: `E2E OG description ${STAMP}`,
  og_image_url: "https://veggiedoor.lovable.app/favicon.svg",
  canonical_url: `https://veggiedoor.lovable.app/?e2e=${STAMP}`,
  twitter_card: "summary_large_image",
  robots: "index, follow",
  schema_json: { "@context": "https://schema.org", "@type": "WebPage", name: `E2E ${STAMP}` },
};

async function upsertSeo() {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  const ctx = await pwRequest.newContext({
    extraHTTPHeaders: {
      apikey: SUPABASE_KEY!,
      authorization: `Bearer ${AUTH}`,
      "content-type": "application/json",
      prefer: "resolution=merge-duplicates,return=representation",
    },
  });
  const res = await ctx.post(`${SUPABASE_URL}/rest/v1/page_seo?on_conflict=path`, {
    data: FIXTURE,
  });
  return { ctx, ok: res.ok(), status: res.status(), body: await res.text() };
}

async function deleteSeo(ctx: Awaited<ReturnType<typeof pwRequest.newContext>> | null) {
  if (!ctx || !SUPABASE_URL) return;
  await ctx.delete(
    `${SUPABASE_URL}/rest/v1/page_seo?path=eq.${encodeURIComponent(PATH)}&title=eq.${encodeURIComponent(FIXTURE.title)}`,
  );
  await ctx.dispose();
}

test.describe("CMS SEO → storefront sync", () => {
  test("meta title, description, OG, canonical, JSON-LD reach the DOM within 10s and persist across refresh", async ({
    page,
  }) => {
    const seed = await upsertSeo();
    if (!seed) test.skip(true, "Missing VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY.");
    if (!seed!.ok)
      test.skip(
        true,
        `page_seo upsert refused (${seed!.status}) — grant anon upsert or set SUPABASE_TEST_JWT. Body: ${seed!.body.slice(0, 200)}`,
      );

    try {
      // 1. First visit — SiteSeoHandler mounts on client and injects tags.
      await page.goto(`${BASE}${PATH}`);
      const deadline = Date.now() + 10_000;
      let lastTitle = "";
      while (Date.now() < deadline) {
        lastTitle = await page.title();
        if (lastTitle === FIXTURE.title) break;
        await page.waitForTimeout(250);
      }
      expect(lastTitle, "document.title should reflect CMS override within 10s").toBe(
        FIXTURE.title,
      );

      await expect(page.locator('meta[name="description"]')).toHaveAttribute(
        "content",
        FIXTURE.description,
      );
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
        "content",
        FIXTURE.og_title,
      );
      await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
        "content",
        FIXTURE.og_description,
      );
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
        "content",
        FIXTURE.og_image_url,
      );
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        FIXTURE.canonical_url,
      );

      const jsonLd = await page.locator('script[type="application/ld+json"]').allTextContents();
      const hasSchema = jsonLd.some((s) => s.includes(`E2E ${STAMP}`));
      expect(hasSchema, "JSON-LD schema block from CMS should render").toBe(true);

      // 2. Hard refresh — tags must reappear (not just leftover from prior nav).
      await page.reload({ waitUntil: "domcontentloaded" });
      const deadline2 = Date.now() + 10_000;
      while (Date.now() < deadline2 && (await page.title()) !== FIXTURE.title) {
        await page.waitForTimeout(250);
      }
      expect(await page.title(), "title persists after refresh").toBe(FIXTURE.title);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute(
        "content",
        FIXTURE.description,
      );
    } finally {
      await deleteSeo(seed?.ctx ?? null);
    }
  });
});
