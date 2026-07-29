import fs from "node:fs";
import path from "node:path";
import {
  test,
  expect,
  type BrowserContext,
  type ConsoleMessage,
  type Page,
} from "@playwright/test";

/**
 * Account Center QA matrix.
 *
 * Signs in ONCE, then for every account route runs:
 *   open -> load (DB-backed content) -> edit -> save -> refresh (persistence)
 *   -> logout/login (server-side sync) and records API/console failures.
 *
 * Results (plus screenshots) are written to tests/e2e/qa-report/ and turned
 * into a human-readable report by `npm run qa:report`.
 */

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:8080";
const STORAGE_KEY = process.env.LOVABLE_BROWSER_SUPABASE_STORAGE_KEY;
const SESSION_JSON = process.env.LOVABLE_BROWSER_SUPABASE_SESSION_JSON;
const COOKIES_JSON = process.env.LOVABLE_BROWSER_SUPABASE_COOKIES_JSON;
const QA_EMAIL = process.env.QA_EMAIL;
const QA_PASSWORD = process.env.QA_PASSWORD;
const HAS_SESSION = Boolean((STORAGE_KEY && SESSION_JSON) || (QA_EMAIL && QA_PASSWORD));

const OUT_DIR = path.join(process.cwd(), "tests", "e2e", "qa-report");
const SHOTS_DIR = path.join(OUT_DIR, "screenshots");

type Check = "load" | "save" | "persistence" | "sync" | "api" | "console";
type PageResult = {
  route: string;
  label: string;
  checks: Partial<Record<Check, "pass" | "fail" | "skip">>;
  notes: string[];
  screenshot?: string;
  apiErrors: string[];
  consoleErrors: string[];
};

const results: PageResult[] = [];

const ROUTES: Array<{
  route: string;
  label: string;
  expect?: RegExp;
  edit?: { field: string; value: () => string; save: RegExp; verify: string };
}> = [
  { route: "/account", label: "Dashboard" },
  {
    route: "/account/profile",
    label: "Profile",
    edit: {
      field: 'input[name="full_name"], input#full_name',
      value: () => `QA Tester ${Date.now() % 100000}`,
      save: /save/i,
      verify: 'input[name="full_name"], input#full_name',
    },
  },
  { route: "/account/orders", label: "Orders" },
  { route: "/account/track", label: "Order tracking" },
  { route: "/account/live-tracking", label: "Live tracking" },
  { route: "/account/wishlist", label: "Wishlist" },
  { route: "/account/addresses", label: "Addresses" },
  { route: "/account/payment-methods", label: "Payment methods" },
  { route: "/account/rewards", label: "Coupons & rewards" },
  { route: "/account/invite", label: "Invite friends" },
  { route: "/account/inbox", label: "Notification inbox" },
  { route: "/account/notifications", label: "Communication settings" },
  { route: "/account/ai", label: "AI conversations" },
  { route: "/account/security", label: "Security & privacy" },
  { route: "/account/audit", label: "Security audit log" },
  { route: "/account/settings", label: "Account settings" },
  { route: "/account/shopping", label: "Shopping settings" },
  { route: "/account/support", label: "Help & support" },
];

const IGNORED_CONSOLE = [
  /crxlauncher/i,
  /Download the React DevTools/i,
  /favicon/i,
  /ResizeObserver loop/i,
];

function instrument(page: Page) {
  const consoleErrors: string[] = [];
  const apiErrors: string[] = [];
  page.on("console", (msg: ConsoleMessage) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (IGNORED_CONSOLE.some((r) => r.test(text))) return;
    consoleErrors.push(text);
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));
  page.on("response", (res) => {
    const url = res.url();
    if (res.status() >= 400 && (url.includes("/rest/v1/") || url.includes("/_serverFn/") || url.includes("/api/"))) {
      apiErrors.push(`${res.status()} ${res.request().method()} ${url}`);
    }
  });
  return { consoleErrors, apiErrors };
}

async function signIn(context: BrowserContext, page: Page) {
  if (STORAGE_KEY && SESSION_JSON) {
    if (COOKIES_JSON) {
      const cookies = JSON.parse(COOKIES_JSON) as Array<Record<string, unknown>>;
      await context.addCookies(cookies.map((c) => ({ ...c, url: BASE_URL })) as never);
    }
    await page.goto("/");
    await page.evaluate(
      ([key, value]) => window.localStorage.setItem(key as string, value as string),
      [STORAGE_KEY, SESSION_JSON],
    );
    return;
  }
  // Fall back to a real password sign-in through the QA injector page.
  await page.goto("/qa/session");
  await page.fill('input[type="email"]', QA_EMAIL!);
  await page.fill('input[type="password"]', QA_PASSWORD!);
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await expect(page.getByText(/authenticated/i).first()).toBeVisible({ timeout: 15_000 });
}

async function settle(page: Page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(400);
}

test.describe("Account Center QA matrix", () => {
  test.skip(!HAS_SESSION, "No QA session available (set QA_EMAIL/QA_PASSWORD or inject a session).");
  test.describe.configure({ mode: "serial" });
  test.setTimeout(180_000);

  test.beforeAll(() => {
    fs.mkdirSync(SHOTS_DIR, { recursive: true });
  });

  test("open → load → edit → save → refresh → logout/login", async ({ page, context }) => {
    const { consoleErrors, apiErrors } = instrument(page);
    await signIn(context, page);

    let savedValue: string | null = null;

    for (const entry of ROUTES) {
      const before = { c: consoleErrors.length, a: apiErrors.length };
      const result: PageResult = {
        route: entry.route,
        label: entry.label,
        checks: {},
        notes: [],
        apiErrors: [],
        consoleErrors: [],
      };

      // open + load
      await page.goto(entry.route);
      await settle(page);
      const bouncedToAuth = new URL(page.url()).pathname.startsWith("/auth");
      const spinnerStuck = await page
        .locator('[data-loading="true"], [role="status"][aria-busy="true"]')
        .first()
        .isVisible()
        .catch(() => false);
      const hasMain = await page.locator("main, h1").first().isVisible().catch(() => false);
      result.checks.load = !bouncedToAuth && hasMain && !spinnerStuck ? "pass" : "fail";
      if (bouncedToAuth) result.notes.push("Redirected to /auth — session not accepted.");
      if (spinnerStuck) result.notes.push("Terminal loading spinner still visible after load.");

      const shot = path.join(SHOTS_DIR, `${entry.route.replace(/\W+/g, "_")}.png`);
      await page.screenshot({ path: shot });
      result.screenshot = path.relative(OUT_DIR, shot);

      // edit + save + refresh persistence
      if (entry.edit) {
        const field = page.locator(entry.edit.field).first();
        if (await field.isVisible().catch(() => false)) {
          const value = entry.edit.value();
          await field.fill(value);
          const saveBtn = page.getByRole("button", { name: entry.edit.save }).first();
          await saveBtn.click();
          await settle(page);
          result.checks.save = "pass";

          await page.reload();
          await settle(page);
          const persisted = await page.locator(entry.edit.verify).first().inputValue().catch(() => "");
          result.checks.persistence = persisted === value ? "pass" : "fail";
          if (persisted !== value) result.notes.push(`Expected "${value}" after reload, got "${persisted}".`);
          savedValue = value;
        } else {
          result.checks.save = "skip";
          result.checks.persistence = "skip";
          result.notes.push("Editable field not found on the page.");
        }
      } else {
        result.checks.save = "skip";
        result.checks.persistence = "skip";
      }

      result.apiErrors = apiErrors.slice(before.a);
      result.consoleErrors = consoleErrors.slice(before.c);
      result.checks.api = result.apiErrors.length === 0 ? "pass" : "fail";
      result.checks.console = result.consoleErrors.length === 0 ? "pass" : "fail";
      results.push(result);
    }

    // logout -> login, then confirm the saved value came back from the server.
    await page.evaluate(async () => {
      const mod = await import("/src/integrations/supabase/client.ts");
      await mod.supabase.auth.signOut();
    }).catch(async () => {
      await page.goto("/qa/session");
      await page.getByRole("button", { name: /sign out/i }).click();
    });
    await page.context().clearCookies();
    await page.goto("/account");
    await settle(page);
    const gated = new URL(page.url()).pathname.startsWith("/auth");

    await signIn(context, page);
    await page.goto("/account/profile");
    await settle(page);
    const after = await page
      .locator('input[name="full_name"], input#full_name')
      .first()
      .inputValue()
      .catch(() => "");

    const profile = results.find((r) => r.route === "/account/profile");
    if (profile) {
      profile.checks.sync = savedValue && after === savedValue ? "pass" : gated ? "fail" : "skip";
      if (savedValue && after !== savedValue) {
        profile.notes.push(`After logout/login the server returned "${after}" (expected "${savedValue}").`);
      }
    }
    results.forEach((r) => {
      if (!r.checks.sync) r.checks.sync = gated ? "pass" : "fail";
    });

    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(
      path.join(OUT_DIR, "results.json"),
      JSON.stringify({ generatedAt: new Date().toISOString(), baseUrl: BASE_URL, results }, null, 2),
    );

    const failed = results.filter((r) => Object.values(r.checks).includes("fail"));
    expect(
      failed.map((f) => `${f.label} (${f.route}): ${f.notes.join(" | ") || "see report"}`),
      "pages with failing QA checks",
    ).toEqual([]);
  });
});