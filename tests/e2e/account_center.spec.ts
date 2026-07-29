import {
  test,
  expect,
  type ConsoleMessage,
  type Page,
  type BrowserContext,
} from "@playwright/test";

/**
 * Signed-in Account Center suite.
 *
 * Signs in ONCE per worker (the Supabase session is injected from the
 * sandbox-provided env vars, the same handshake the app client uses) and then:
 *   1. visits every account route and asserts it loads without bouncing to
 *      /auth, without a terminal spinner, and without hydration warnings;
 *   2. saves a value on the profile and asserts it persists after reload;
 *   3. simulates logout -> login and asserts the saved value and the
 *      wishlist are still synchronized from the server.
 *
 * Without the env vars the suite skips so CI without secrets stays green.
 */

const STORAGE_KEY = process.env.LOVABLE_BROWSER_SUPABASE_STORAGE_KEY;
const SESSION_JSON = process.env.LOVABLE_BROWSER_SUPABASE_SESSION_JSON;
const COOKIES_JSON = process.env.LOVABLE_BROWSER_SUPABASE_COOKIES_JSON;
const HAS_SESSION = Boolean(STORAGE_KEY && SESSION_JSON);
const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:8080";

const HYDRATION_PATTERNS = [
  /Hydration failed/i,
  /did not match/i,
  /Text content does not match/i,
  /error #(418|423|425)\b/i,
];
const IGNORED = [/crxlauncher/i, /Download the React DevTools/i, /Failed to load resource/i];

function collectConsole(page: Page) {
  const errors: string[] = [];
  const hydration: string[] = [];
  page.on("console", (msg: ConsoleMessage) => {
    const text = msg.text();
    if (IGNORED.some((r) => r.test(text))) return;
    if (HYDRATION_PATTERNS.some((r) => r.test(text))) hydration.push(text);
    if (msg.type() === "error") errors.push(text);
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return { errors, hydration };
}

/** Inject the Supabase session so the protected layout lets us through. */
async function signIn(context: BrowserContext, page: Page) {
  if (COOKIES_JSON) {
    const cookies = JSON.parse(COOKIES_JSON) as Array<Record<string, unknown>>;
    await context.addCookies(cookies.map((c) => ({ ...c, url: BASE_URL })) as never);
  }
  await page.goto("/");
  await page.evaluate(
    ([key, value]) => window.localStorage.setItem(key as string, value as string),
    [STORAGE_KEY, SESSION_JSON],
  );
}

/** Drop every client-side trace of the session, the way sign-out does. */
async function signOut(page: Page) {
  await page.goto("/");
  await page.evaluate(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
}

async function openAccountRoute(page: Page, path: string) {
  const response = await page.goto(path, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  return response;
}

/** No async section may still be spinning once the route has settled. */
async function expectNoTerminalSpinner(page: Page, path: string) {
  await expect
    .poll(async () => page.locator('[data-loading="true"], [role="status"]').count(), {
      timeout: 20_000,
      message: `${path} left a spinner running`,
    })
    .toBe(0);
}

const ACCOUNT_ROUTES = [
  "/account",
  "/account/profile",
  "/account/orders",
  "/account/track",
  "/account/live-tracking",
  "/account/wishlist",
  "/account/addresses",
  "/account/payment-methods",
  "/account/rewards",
  "/account/invite",
  "/account/inbox",
  "/account/notifications",
  "/account/ai",
  "/account/security",
  "/account/audit",
  "/account/settings",
  "/account/shopping",
  "/account/support",
];

test.describe("account center (signed in)", () => {
  test.skip(!HAS_SESSION, "No injected Supabase session available in this environment");

  for (const path of ACCOUNT_ROUTES) {
    test(`loads ${path}`, async ({ context, page }) => {
      const log = collectConsole(page);
      await signIn(context, page);

      const response = await openAccountRoute(page, path);
      expect(response?.status(), `${path} HTTP status`).toBeLessThan(400);
      expect(page.url(), `${path} should not bounce to /auth`).not.toContain("/auth");

      await expect(page.locator("h1, h2").first()).toBeVisible();
      await expect(page.locator("body")).not.toBeEmpty();
      await expectNoTerminalSpinner(page, path);
      expect(log.hydration, `${path} hydration warnings`).toEqual([]);
    });
  }

  test("rewards shows the coupon redemption history section", async ({ context, page }) => {
    await signIn(context, page);
    await openAccountRoute(page, "/account/rewards");

    await expect(page.getByText(/coupon redemption history/i)).toBeVisible();
    const table = page.getByTestId("redemption-history");
    if (await table.isVisible().catch(() => false)) {
      // Column contract: date, coupon code, status, amount saved.
      for (const header of ["Date", "Coupon code", "Status", "Saved"]) {
        await expect(table.getByRole("columnheader", { name: header })).toBeVisible();
      }
      await expect(table.getByText(/redeemed/i).first()).toBeVisible();
    } else {
      await expect(page.getByText(/no coupons redeemed yet/i)).toBeVisible();
    }
  });

  test("identity fields are editable from Account settings and validate", async ({
    context,
    page,
  }) => {
    await signIn(context, page);
    await openAccountRoute(page, "/account/settings");

    const form = page.getByTestId("identity-form");
    await expect(form).toBeVisible();
    await expect(form.getByLabel("Email")).toBeDisabled();

    // Invalid phone must block the save with an inline error.
    const phone = form.getByLabel("Phone");
    await phone.fill("abc");
    await form.getByRole("button", { name: /save changes/i }).click();
    await expect(page.getByText(/valid phone number/i)).toBeVisible();
    await phone.fill("");
  });

  test("profile save persists across reload and across logout/login", async ({ context, page }) => {
    await signIn(context, page);
    await openAccountRoute(page, "/account/profile");

    const form = page.getByTestId("identity-form");
    const name = form.getByLabel("Display name");
    const original = (await name.inputValue()) || "";
    const probe = `E2E ${Date.now().toString().slice(-6)}`;

    await name.fill(probe);
    await form.getByRole("button", { name: /save changes/i }).click();
    await expect(page.getByText(/profile saved/i)).toBeVisible({ timeout: 15_000 });

    // 1. Survives a reload of the same session.
    await openAccountRoute(page, "/account/profile");
    await expect(page.getByTestId("identity-form").getByLabel("Display name")).toHaveValue(probe, {
      timeout: 15_000,
    });

    // 2. Survives a full logout -> login round trip (server is the source of truth).
    await signOut(page);
    await signIn(context, page);
    await openAccountRoute(page, "/account/settings");
    await expect(page.getByTestId("identity-form").getByLabel("Display name")).toHaveValue(probe, {
      timeout: 15_000,
    });

    // Restore the original value so reruns stay idempotent.
    const restore = page.getByTestId("identity-form");
    await restore.getByLabel("Display name").fill(original);
    await restore.getByRole("button", { name: /save changes/i }).click();
    await expect(page.getByText(/profile saved/i)).toBeVisible({ timeout: 15_000 });
  });

  test("wishlist saves sync back after logout/login", async ({ context, page }) => {
    await signIn(context, page);

    // Save the first product available in the shop.
    await page.goto("/shop", { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle").catch(() => {});
    const heart = page.getByRole("button", { name: /wishlist|save|favourite|favorite/i }).first();
    test.skip(!(await heart.isVisible().catch(() => false)), "No wishlist control on /shop");
    await heart.click();

    await openAccountRoute(page, "/account/wishlist");
    const savedCount = await page.locator("li").count();
    expect(savedCount, "wishlist should contain the saved item").toBeGreaterThan(0);

    await signOut(page);
    await signIn(context, page);
    await openAccountRoute(page, "/account/wishlist");

    // The server copy rehydrates the local store after a fresh sign-in.
    await expect(page.getByText(/no saves yet/i)).toHaveCount(0);
  });
});
