#!/usr/bin/env node
/**
 * End-to-end order flow test.
 *
 * Simulates a real customer placing an order from the storefront, then
 * verifies within a few seconds that the order + line items are visible in
 * the CMS (via the same Data API the CMS reads from).
 *
 * Prerequisites (env vars):
 *   E2E_BASE_URL              e.g. https://veggiedoor.lovable.app
 *   E2E_EMAIL                 test customer email (must already be signed up)
 *   E2E_PASSWORD              test customer password
 *   VITE_SUPABASE_URL         Lovable Cloud URL (public)
 *   VITE_SUPABASE_PUBLISHABLE_KEY  publishable key (public)
 *   E2E_ADMIN_EMAIL           (optional) admin user email for CMS check
 *   E2E_ADMIN_PASSWORD        (optional) admin password
 *
 * Run:  node scripts/e2e/order-flow.mjs
 */
import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";

const {
  E2E_BASE_URL = "http://localhost:8080",
  E2E_EMAIL,
  E2E_PASSWORD,
  VITE_SUPABASE_URL,
  VITE_SUPABASE_PUBLISHABLE_KEY,
  E2E_ADMIN_EMAIL,
  E2E_ADMIN_PASSWORD,
} = process.env;

function req(name, value) {
  if (!value) {
    console.error(`Missing required env var: ${name}`);
    process.exit(2);
  }
  return value;
}

req("E2E_EMAIL", E2E_EMAIL);
req("E2E_PASSWORD", E2E_PASSWORD);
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
    `Timed out after ${timeoutMs}ms waiting for: ${label}. Last: ${JSON.stringify(last)}`,
  );
}

async function placeOrderViaUi() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 1600 } });
  const page = await context.newPage();
  const events = [];
  page.on("console", (m) => events.push({ type: m.type(), text: m.text() }));

  try {
    console.log("→ open /auth");
    await page.goto(`${E2E_BASE_URL}/auth`, { waitUntil: "domcontentloaded" });

    await page.getByLabel(/email/i).fill(E2E_EMAIL);
    await page.getByLabel(/password/i).fill(E2E_PASSWORD);
    await page.getByRole("button", { name: /sign in|log in/i }).click();

    await page.waitForURL((u) => !u.pathname.startsWith("/auth"), { timeout: 15_000 });
    console.log("→ signed in as", E2E_EMAIL);

    console.log("→ open /shop and add a product");
    await page.goto(`${E2E_BASE_URL}/shop`, { waitUntil: "domcontentloaded" });
    await page
      .getByRole("button", { name: /add to cart/i })
      .first()
      .click({ timeout: 15_000 });

    console.log("→ open /cart");
    await page.goto(`${E2E_BASE_URL}/cart`, { waitUntil: "domcontentloaded" });
    await page
      .getByRole("link", { name: /checkout/i })
      .first()
      .click({ timeout: 15_000 });

    console.log("→ complete checkout wizard");
    // Steps: address → delivery → payment → review → confirmation. Buttons are
    // labelled "Continue"/"Place order". Clicking whichever primary CTA is
    // present advances the wizard until the confirmation screen appears.
    for (let step = 0; step < 6; step++) {
      const placed = await page
        .getByText(/order confirmed|order placed|confirmation/i)
        .first()
        .isVisible()
        .catch(() => false);
      if (placed) break;
      const cta = page
        .getByRole("button", { name: /place order|continue|review|pay|next/i })
        .first();
      if (!(await cta.isVisible().catch(() => false))) break;
      await cta.click().catch(() => {});
      await page.waitForTimeout(500);
    }

    // Grab the current user id so we can scope the DB verification.
    const userId = await page.evaluate(() => {
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith("sb-") && key.endsWith("-auth-token")) {
          try {
            return JSON.parse(window.localStorage.getItem(key)).user.id;
          } catch {
            /* noop */
          }
        }
      }
      return null;
    });
    if (!userId) throw new Error("Could not extract signed-in user id from browser session");
    console.log("→ signed-in user id:", userId);

    return { userId };
  } finally {
    await browser.close();
  }
}

async function verifyInCms(userId, since) {
  console.log("→ signing into Data API as customer to read own order");
  const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
    email: E2E_EMAIL,
    password: E2E_PASSWORD,
  });
  if (authErr) throw new Error(`Data API sign-in failed: ${authErr.message}`);
  if (authData.user?.id !== userId)
    console.warn("! browser and Data API user ids differ", {
      browser: userId,
      api: authData.user?.id,
    });

  const order = await waitFor(
    async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id, status, total, created_at")
        .eq("user_id", userId)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) return null;
      return data ?? null;
    },
    { timeoutMs: 10_000, everyMs: 500, label: "orders row for user" },
  );
  console.log("✓ order row visible in Data API within 10s:", order);

  const items = await waitFor(
    async () => {
      const { data, error } = await supabase
        .from("order_items")
        .select("product_slug, product_name, quantity, weight_grams, unit_price, line_total")
        .eq("order_id", order.id);
      if (error) return null;
      return data && data.length > 0 ? data : null;
    },
    { timeoutMs: 10_000, everyMs: 500, label: "order_items rows" },
  );
  console.log(`✓ ${items.length} line item(s) visible:`);
  for (const i of items)
    console.log("   -", i.product_slug, `${i.quantity}× ${i.weight_grams}g`, `= ₹${i.line_total}`);

  // Optional: also verify an admin session sees the same order (mirrors CMS).
  if (E2E_ADMIN_EMAIL && E2E_ADMIN_PASSWORD) {
    console.log("→ verifying admin CMS view sees the order");
    await supabase.auth.signOut();
    const { error: adminErr } = await supabase.auth.signInWithPassword({
      email: E2E_ADMIN_EMAIL,
      password: E2E_ADMIN_PASSWORD,
    });
    if (adminErr) throw new Error(`Admin sign-in failed: ${adminErr.message}`);
    const { data: adminView, error: adminReadErr } = await supabase
      .from("orders")
      .select("id, user_id, total, status")
      .eq("id", order.id)
      .maybeSingle();
    if (adminReadErr) throw adminReadErr;
    if (!adminView)
      throw new Error("Admin cannot read the order — RLS misconfigured for admin role");
    console.log("✓ admin CMS row:", adminView);
  }
  await supabase.auth.signOut();
  return { order, items };
}

(async () => {
  const started = new Date(Date.now() - 5_000).toISOString();
  const { userId } = await placeOrderViaUi();
  const result = await verifyInCms(userId, started);
  console.log("\n✅ E2E order flow passed");
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
})().catch((err) => {
  console.error("\n❌ E2E order flow failed");
  console.error(err?.stack ?? err);
  process.exit(1);
});
