#!/usr/bin/env node
/**
 * End-to-end hero-sync test.
 *
 * Publishes a new hero video URL + toggles a settings change through the
 * Supabase Data API (as an authenticated admin), then loads the storefront
 * in a real browser and verifies the change is visible within 10 seconds —
 * including the exact hero video source URL.
 *
 * Env vars:
 *   E2E_BASE_URL                     default http://localhost:8080
 *   E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD   admin credentials (required)
 *   VITE_SUPABASE_URL                required
 *   VITE_SUPABASE_PUBLISHABLE_KEY    required
 *   E2E_HERO_VIDEO_URL               optional — override the URL we publish
 *
 * Run:  node scripts/e2e/hero-sync.mjs
 */
import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";

const {
  E2E_BASE_URL = "http://localhost:8080",
  E2E_ADMIN_EMAIL,
  E2E_ADMIN_PASSWORD,
  VITE_SUPABASE_URL,
  VITE_SUPABASE_PUBLISHABLE_KEY,
  E2E_HERO_VIDEO_URL,
} = process.env;

function req(name, v) {
  if (!v) {
    console.error(`Missing required env var: ${name}`);
    process.exit(2);
  }
  return v;
}
req("E2E_ADMIN_EMAIL", E2E_ADMIN_EMAIL);
req("E2E_ADMIN_PASSWORD", E2E_ADMIN_PASSWORD);
req("VITE_SUPABASE_URL", VITE_SUPABASE_URL);
req("VITE_SUPABASE_PUBLISHABLE_KEY", VITE_SUPABASE_PUBLISHABLE_KEY);

const supabase = createClient(VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function waitFor(fn, { timeoutMs = 10_000, everyMs = 500, label }) {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fn();
      if (r) return r;
      last = r;
    } catch (e) {
      last = e;
    }
    await new Promise((r) => setTimeout(r, everyMs));
  }
  throw new Error(
    `Timed out after ${timeoutMs}ms waiting for: ${label}. last=${JSON.stringify(last)}`,
  );
}

async function main() {
  console.log("→ Signing in admin via Data API…");
  const { data: auth, error: authErr } = await supabase.auth.signInWithPassword({
    email: E2E_ADMIN_EMAIL,
    password: E2E_ADMIN_PASSWORD,
  });
  if (authErr) throw authErr;
  console.log("  admin uid:", auth.user?.id);

  // Snapshot current row so we can restore afterwards.
  const { data: before, error: readErr } = await supabase
    .from("site_settings")
    .select("value, is_public, updated_at")
    .eq("key", "general")
    .maybeSingle();
  if (readErr) throw readErr;
  const baseValue = before?.value ?? {};

  const heroUrl = E2E_HERO_VIDEO_URL || `https://cdn.example.com/e2e/hero-${Date.now()}.mp4`;
  const headline = `E2E hero sync ${new Date().toISOString()}`;
  const nextValue = {
    ...baseValue,
    hero_video_url: heroUrl,
    hero_video_enabled: true,
    hero_headline: headline,
  };

  console.log("→ Publishing new hero + headline via CMS upsert…");
  const { error: upErr } = await supabase
    .from("site_settings")
    .upsert({ key: "general", value: nextValue, is_public: true }, { onConflict: "key" });
  if (upErr) throw upErr;

  const browser = await chromium.launch({ headless: true });
  try {
    const context = (await browser.new_context)
      ? await browser.new_context({ viewport: { width: 1280, height: 1800 } })
      : await browser.newContext({ viewport: { width: 1280, height: 1800 } });
    const page = await context.newPage();
    console.log(`→ Loading storefront ${E2E_BASE_URL} …`);
    await page.goto(E2E_BASE_URL, { waitUntil: "domcontentloaded" });

    await waitFor(
      async () => {
        // Force the app to re-read (mirrors a real visitor returning to the tab).
        await page.evaluate(() => {
          try {
            new BroadcastChannel("veggiedoor:cms").postMessage({
              table: "site_settings",
              op: "update",
            });
          } catch {}
        });
        const found = await page.evaluate(
          async (needle) => {
            const html = document.body.innerText || "";
            const videos = Array.from(document.querySelectorAll("video, video source"))
              .map((el) => el.getAttribute("src") || "")
              .filter(Boolean);
            return {
              hasHeadline: html.includes(needle.headline),
              videos,
              headlineSample: html.slice(0, 300),
            };
          },
          { headline },
        );
        if (!found.hasHeadline) return null;
        if (!found.videos.some((s) => s.includes(heroUrl))) return null;
        return found;
      },
      { timeoutMs: 10_000, everyMs: 500, label: "storefront shows new headline + hero video URL" },
    );

    console.log("✓ Storefront reflects new headline and hero video URL within 10s.");
  } finally {
    await browser.close();
    // Restore prior settings row so repeated runs stay clean.
    await supabase
      .from("site_settings")
      .upsert(
        { key: "general", value: baseValue, is_public: before?.is_public ?? true },
        { onConflict: "key" },
      );
    console.log("→ Restored previous settings row.");
  }
}

main().catch((e) => {
  console.error("E2E hero-sync FAILED:", e);
  process.exit(1);
});
