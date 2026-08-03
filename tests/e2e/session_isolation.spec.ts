import { test, expect, type BrowserContext, type Page } from "@playwright/test";

// Cross-session isolation E2E.
//
// Verifies that the storefront customer session and the admin CMS session
// are stored under distinct localStorage keys and neither can see the
// other after refresh or in a new tab. Skips if the required env creds
// aren't provided (so it stays CI-safe on forks).

const CUSTOMER_EMAIL = process.env.E2E_CUSTOMER_EMAIL;
const CUSTOMER_PASS = process.env.E2E_CUSTOMER_PASS;
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL;
const ADMIN_PASS = process.env.E2E_ADMIN_PASS;

const CUSTOMER_KEY = "sb-veggiedoor-auth"; // shared client (see integrations/supabase/client.ts)
const ADMIN_KEY = "sb-veggiedoor-admin-auth"; // dedicated admin client

const haveCreds = Boolean(CUSTOMER_EMAIL && CUSTOMER_PASS && ADMIN_EMAIL && ADMIN_PASS);

test.describe("session isolation", () => {
  test.skip(!haveCreds, "E2E_CUSTOMER_* / E2E_ADMIN_* env vars are not set");

  async function readSessionUser(page: Page, key: string): Promise<string | null> {
    return await page.evaluate((k) => {
      try {
        const raw = window.localStorage.getItem(k);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed?.user?.id ?? parsed?.currentSession?.user?.id ?? null;
      } catch {
        return null;
      }
    }, key);
  }

  async function signInCustomer(page: Page) {
    await page.goto("/auth", { waitUntil: "domcontentloaded" });
    await page.getByLabel(/email/i).first().fill(CUSTOMER_EMAIL!);
    await page
      .getByLabel(/password/i)
      .first()
      .fill(CUSTOMER_PASS!);
    await page
      .getByRole("button", { name: /sign in|log in/i })
      .first()
      .click();
    await page.waitForURL((u) => !u.pathname.startsWith("/auth"), { timeout: 15_000 });
  }

  async function signInAdmin(page: Page) {
    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    // AdminLoginScreen renders under [data-admin-login].
    await page.waitForSelector("[data-admin-login]", { timeout: 10_000 });
    await page.locator("[data-admin-login] input[type=email]").fill(ADMIN_EMAIL!);
    await page.locator("[data-admin-login] input[type=password]").fill(ADMIN_PASS!);
    await page.getByRole("button", { name: /sign in to admin/i }).click();
    await page.waitForSelector("[data-admin-shell]", { timeout: 15_000 });
  }

  test("customer + admin sessions do not leak into each other", async ({ browser }) => {
    const ctx: BrowserContext = await browser.newContext();
    const page = await ctx.newPage();

    // 1. Customer signs in.
    await signInCustomer(page);
    const customerId = await readSessionUser(page, CUSTOMER_KEY);
    expect(customerId, "customer session must be stored under customer key").toBeTruthy();
    // Admin key must be empty at this point.
    expect(await readSessionUser(page, ADMIN_KEY)).toBeNull();

    // 2. Same browser context, now sign into /admin.
    await signInAdmin(page);
    const adminId = await readSessionUser(page, ADMIN_KEY);
    expect(adminId, "admin session must be stored under admin key").toBeTruthy();
    // Customer key must still hold the original user.
    expect(await readSessionUser(page, CUSTOMER_KEY)).toBe(customerId);
    // Different users.
    expect(adminId).not.toBe(customerId);

    // 3. Refresh /admin \u2014 admin session survives, no storefront chrome leaks in.
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("[data-admin-shell]")).toHaveCount(1);
    await expect(page.locator("[data-storefront-chrome]")).toHaveCount(0);
    expect(await readSessionUser(page, ADMIN_KEY)).toBe(adminId);

    // 4. Navigate back to storefront /account \u2014 customer session still valid.
    await page.goto("/account", { waitUntil: "domcontentloaded" });
    // Must not have been kicked to /auth.
    expect(page.url()).not.toContain("/auth");
    expect(await readSessionUser(page, CUSTOMER_KEY)).toBe(customerId);

    // 5. New tab in same context (shares storage) \u2014 both sessions visible; neither leaked.
    const tab2 = await ctx.newPage();
    await tab2.goto("/admin", { waitUntil: "domcontentloaded" });
    await expect(tab2.locator("[data-admin-shell]")).toHaveCount(1);
    expect(await readSessionUser(tab2, ADMIN_KEY)).toBe(adminId);
    expect(await readSessionUser(tab2, CUSTOMER_KEY)).toBe(customerId);

    // 6. Sign out of admin \u2014 customer session must remain intact.
    await tab2
      .getByRole("button", { name: /sign out/i })
      .first()
      .click();
    await tab2.waitForSelector("[data-admin-login]", { timeout: 10_000 });
    expect(await readSessionUser(tab2, ADMIN_KEY)).toBeNull();
    expect(await readSessionUser(tab2, CUSTOMER_KEY)).toBe(customerId);

    await ctx.close();
  });

  test("fresh context (new tab, no cookies) starts with no admin cookie", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    // No cookie \u2192 SSR renders the login screen, never the admin shell.
    await expect(page.locator("[data-admin-login]")).toHaveCount(1);
    await expect(page.locator("[data-admin-shell]")).toHaveCount(0);
    await expect(page.locator("[data-storefront-chrome]")).toHaveCount(0);
    await ctx.close();
  });
});
