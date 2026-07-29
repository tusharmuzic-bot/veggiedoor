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
 * Run a single page with QA_ROUTES=/account/profile (comma separated, or a
 * substring like "profile"). Flaky assertions are retried and the reason for
 * every retry is recorded per page in the report.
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
const ROUTE_FILTER = (process.env.QA_ROUTES ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const MAX_ATTEMPTS = Number(process.env.QA_RETRIES ?? 2);

const OUT_DIR = path.join(process.cwd(), "tests", "e2e", "qa-report");
const SHOTS_DIR = path.join(OUT_DIR, "screenshots");

type Check = "load" | "save" | "persistence" | "sync" | "api" | "console";
type FlakyStep = { step: string; attempts: number; reason: string };
type PageResult = {
  route: string;
  label: string;
  checks: Partial<Record<Check, "pass" | "fail" | "skip">>;
  notes: string[];
  screenshot?: string;
  apiErrors: string[];
  consoleErrors: string[];
  flaky: FlakyStep[];
  durationMs: number;
};

const results: PageResult[] = [];

const ALL_ROUTES: Array<{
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

const ROUTES = ROUTE_FILTER.length
  ? ALL_ROUTES.filter((r) =>
      ROUTE_FILTER.some(
        (f) =>
          r.route === f ||
          r.route.endsWith(f) ||
          r.route.includes(f) ||
          r.label.toLowerCase() === f.toLowerCase(),
      ),
    )
  : ALL_ROUTES;

const IGNORED_CONSOLE = [
  /crxlauncher/i,
  /Download the React DevTools/i,
  /favicon/i,
  /ResizeObserver loop/i,
];

/**
 * Retries a flaky assertion. Records every failed attempt (with the reason) so
 * the report can show which step was unstable even when it eventually passed.
 */
async function retry<T>(
  step: string,
  sink: FlakyStep[],
  fn: (attempt: number) => Promise<T>,
  options: { attempts?: number; onRetry?: () => Promise<void> } = {},
): Promise<{ value: T | null; ok: boolean; reason?: string }> {
  const attempts = options.attempts ?? MAX_ATTEMPTS;
  let lastReason = "";
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const value = await fn(attempt);
      if (attempt > 1) {
        sink.push({
          step,
          attempts: attempt,
          reason: `Recovered on attempt ${attempt}. First failure: ${lastReason}`,
        });
      }
      return { value, ok: true };
    } catch (err) {
      lastReason = err instanceof Error ? err.message.split("\n")[0] : String(err);
      if (attempt < attempts) {
        await options.onRetry?.();
      }
    }
  }
  sink.push({ step, attempts, reason: `Failed after ${attempts} attempts: ${lastReason}` });
  return { value: null, ok: false, reason: lastReason };
}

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
    if (
      res.status() >= 400 &&
      (url.includes("/rest/v1/") || url.includes("/_serverFn/") || url.includes("/api/"))
    ) {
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
  test.skip(
    !HAS_SESSION,
    "No QA session available (set QA_EMAIL/QA_PASSWORD or inject a session).",
  );
  test.describe.configure({ mode: "serial" });
  test.setTimeout(240_000);

  test.beforeAll(() => {
    fs.mkdirSync(SHOTS_DIR, { recursive: true });
  });

  test("open → load → edit → save → refresh → logout/login", async ({ page, context }) => {
    const { consoleErrors, apiErrors } = instrument(page);
    await signIn(context, page);

    let savedValue: string | null = null;

    for (const entry of ROUTES) {
      const startedAt = Date.now();
      const before = { c: consoleErrors.length, a: apiErrors.length };
      const result: PageResult = {
        route: entry.route,
        label: entry.label,
        checks: {},
        notes: [],
        apiErrors: [],
        consoleErrors: [],
        flaky: [],
        durationMs: 0,
      };

      // open + load (retried: first paint / hydration is the flakiest step)
      const load = await retry(
        "load",
        result.flaky,
        async () => {
          await page.goto(entry.route);
          await settle(page);
          const bouncedToAuth = new URL(page.url()).pathname.startsWith("/auth");
          if (bouncedToAuth) throw new Error("Redirected to /auth — session not accepted.");
          const spinnerStuck = await page
            .locator('[data-loading="true"], [role="status"][aria-busy="true"]')
            .first()
            .isVisible()
            .catch(() => false);
          if (spinnerStuck) throw new Error("Terminal loading spinner still visible after load.");
          const hasMain = await page
            .locator("main, h1")
            .first()
            .isVisible()
            .catch(() => false);
          if (!hasMain) throw new Error("No <main> or <h1> rendered.");
          return { bouncedToAuth };
        },
        { onRetry: () => page.waitForTimeout(1_000) },
      );
      result.checks.load = load.ok ? "pass" : "fail";
      if (!load.ok && load.reason) result.notes.push(load.reason);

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

          const persistence = await retry(
            "persistence",
            result.flaky,
            async () => {
              await page.reload();
              await settle(page);
              const persisted = await page
                .locator(entry.edit!.verify)
                .first()
                .inputValue()
                .catch(() => "");
              if (persisted !== value)
                throw new Error(`Expected "${value}" after reload, got "${persisted}".`);
              return persisted;
            },
            { onRetry: () => page.waitForTimeout(1_500) },
          );
          result.checks.persistence = persistence.ok ? "pass" : "fail";
          if (!persistence.ok && persistence.reason) result.notes.push(persistence.reason);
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
      result.durationMs = Date.now() - startedAt;
      results.push(result);
    }

    // logout -> login, then confirm the saved value came back from the server.
    await page
      .evaluate(async () => {
        const mod = await import("/src/integrations/supabase/client.ts");
        await mod.supabase.auth.signOut();
      })
      .catch(async () => {
        await page.goto("/qa/session");
        await page.getByRole("button", { name: /sign out/i }).click();
      });
    await page.context().clearCookies();
    await page.goto("/account");
    await settle(page);
    const gated = new URL(page.url()).pathname.startsWith("/auth");

    await signIn(context, page);
    const profile = results.find((r) => r.route === "/account/profile");
    if (profile && savedValue) {
      const sync = await retry(
        "sync",
        profile.flaky,
        async () => {
          await page.goto("/account/profile");
          await settle(page);
          const after = await page
            .locator('input[name="full_name"], input#full_name')
            .first()
            .inputValue()
            .catch(() => "");
          if (after !== savedValue) {
            throw new Error(
              `After logout/login the server returned "${after}" (expected "${savedValue}").`,
            );
          }
          return after;
        },
        { onRetry: () => page.waitForTimeout(1_500) },
      );
      profile.checks.sync = sync.ok ? "pass" : "fail";
      if (!sync.ok && sync.reason) profile.notes.push(sync.reason);
    }
    results.forEach((r) => {
      if (!r.checks.sync) r.checks.sync = gated ? "pass" : "fail";
      if (!gated && !r.checks.sync)
        r.notes.push("Signed-out visit to /account was not gated by /auth.");
    });

    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(
      path.join(OUT_DIR, "results.json"),
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          baseUrl: BASE_URL,
          routeFilter: ROUTE_FILTER,
          partial: ROUTE_FILTER.length > 0,
          maxAttempts: MAX_ATTEMPTS,
          results,
        },
        null,
        2,
      ),
    );

    const failed = results.filter((r) => Object.values(r.checks).includes("fail"));
    expect(
      failed.map((f) => `${f.label} (${f.route}): ${f.notes.join(" | ") || "see report"}`),
      "pages with failing QA checks",
    ).toEqual([]);
  });
});
