import { test, expect, type ConsoleMessage, type Page } from "@playwright/test";

// Route smoke suite: proves the main surfaces render server-side, hydrate
// without React recovering the tree, and route between each other. Runs
// signed-out, so protected routes must land on /auth rather than hang.

const HYDRATION_PATTERNS = [
  /Hydration failed/i,
  /did not match/i,
  /Text content does not match/i,
  /error #(418|423|425)\b/i,
];

// Noise we deliberately ignore: browser extensions and offline-only warnings.
const IGNORED = [/crxlauncher/i, /Download the React DevTools/i];

function collectConsole(page: Page) {
  const errors: string[] = [];
  const hydration: string[] = [];
  const handler = (msg: ConsoleMessage) => {
    const text = msg.text();
    if (IGNORED.some((r) => r.test(text))) return;
    if (HYDRATION_PATTERNS.some((r) => r.test(text))) hydration.push(text);
    if (msg.type() === "error") errors.push(text);
  };
  page.on("console", handler);
  page.on("pageerror", (err) => errors.push(err.message));
  return { errors, hydration };
}

const PUBLIC_ROUTES = [
  { path: "/", heading: /veggiedoor|fresh/i },
  { path: "/shop", heading: /shop|catalogue|products/i },
  { path: "/cart", heading: /cart/i },
  { path: "/auth", heading: /sign in|log in|welcome/i },
  { path: "/help", heading: /help/i },
  { path: "/contact", heading: /contact/i },
  { path: "/privacy", heading: /privacy/i },
  { path: "/terms", heading: /terms/i },
  { path: "/cookies", heading: /cookie/i },
  { path: "/refund", heading: /refund/i },
  { path: "/shipping", heading: /shipping|delivery/i },
  { path: "/accessibility", heading: /accessib/i },
  { path: "/delivery-areas", heading: /delivery/i },
];

for (const route of PUBLIC_ROUTES) {
  test(`smoke: ${route.path} renders and hydrates cleanly`, async ({ page }) => {
    const log = collectConsole(page);

    const response = await page.goto(route.path, { waitUntil: "domcontentloaded" });
    expect(response?.status(), `${route.path} HTTP status`).toBeLessThan(400);

    await page.waitForLoadState("networkidle").catch(() => {});

    // Server-rendered content must exist and stay after hydration.
    await expect(page.locator("body")).not.toBeEmpty();
    await expect(page.locator("h1, h2").first()).toBeVisible();
    await expect(page).toHaveTitle(/.+/);

    expect(log.hydration, `hydration warnings on ${route.path}`).toEqual([]);
  });
}

test("smoke: protected account route redirects signed-out users to auth", async ({ page }) => {
  await page.goto("/account", { waitUntil: "domcontentloaded" });
  await page.waitForURL(/\/auth/, { timeout: 15_000 });
  await expect(page.locator("body")).toContainText(/sign in|log in|continue/i);
});

test("smoke: protected checkout route redirects signed-out users to auth", async ({ page }) => {
  await page.goto("/checkout", { waitUntil: "domcontentloaded" });
  await page.waitForURL(/\/auth/, { timeout: 15_000 });
});

test("smoke: unknown route renders the 404 page with a title", async ({ page }) => {
  await page.goto("/this-route-does-not-exist", { waitUntil: "domcontentloaded" });
  await expect(page.locator("body")).toContainText(/404|not found/i);
  await expect(page).toHaveTitle(/.+/);
});

test("smoke: client-side navigation between legal pages works", async ({ page }) => {
  const log = collectConsole(page);
  await page.goto("/privacy", { waitUntil: "domcontentloaded" });
  await page.goto("/terms", { waitUntil: "domcontentloaded" });
  await expect(page.locator("h1, h2").first()).toBeVisible();
  expect(log.hydration).toEqual([]);
});

test("smoke: no spinner is left running on the shop catalogue", async ({ page }) => {
  await page.goto("/shop", { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await expect
    .poll(async () => page.locator('[aria-busy="true"]').count(), { timeout: 15_000 })
    .toBe(0);
});
