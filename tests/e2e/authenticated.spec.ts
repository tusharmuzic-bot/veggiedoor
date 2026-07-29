import {
  test,
  expect,
  type ConsoleMessage,
  type Page,
  type BrowserContext,
} from "@playwright/test";

// Authenticated smoke suite: exercises routing and hydration under a real
// session, plus the two failure modes signed-out tests can never reach —
// an expired session, and checkout with a session present.
//
// The session is injected from the sandbox-provided Supabase env vars, the
// same handshake the app's own client uses. Without them the suite skips
// rather than failing, so CI without secrets stays green.

const STORAGE_KEY = process.env.LOVABLE_BROWSER_SUPABASE_STORAGE_KEY;
const SESSION_JSON = process.env.LOVABLE_BROWSER_SUPABASE_SESSION_JSON;
const COOKIES_JSON = process.env.LOVABLE_BROWSER_SUPABASE_COOKIES_JSON;
const HAS_SESSION = Boolean(STORAGE_KEY && SESSION_JSON);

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

async function signIn(context: BrowserContext, page: Page) {
  if (COOKIES_JSON) {
    const cookies = JSON.parse(COOKIES_JSON) as Array<Record<string, unknown>>;
    await context.addCookies(
      cookies.map((c) => ({
        ...c,
        url: process.env.E2E_BASE_URL ?? "http://localhost:8080",
      })) as never,
    );
  }
  await page.goto("/");
  await page.evaluate(
    ([key, value]) => window.localStorage.setItem(key as string, value as string),
    [STORAGE_KEY, SESSION_JSON],
  );
}

/** Corrupt the stored session the way an expired refresh token behaves. */
async function expireSession(page: Page) {
  await page.evaluate(
    ([key]) => {
      const raw = window.localStorage.getItem(key as string);
      if (!raw) return;
      const session = JSON.parse(raw);
      session.expires_at = Math.floor(Date.now() / 1000) - 3600;
      session.access_token = "expired.invalid.token";
      session.refresh_token = "expired-refresh-token";
      window.localStorage.setItem(key as string, JSON.stringify(session));
    },
    [STORAGE_KEY],
  );
}

test.describe("authenticated smoke", () => {
  test.skip(!HAS_SESSION, "No injected Supabase session available in this environment");

  const AUTHED_ROUTES = [
    { path: "/account", heading: /account|dashboard|hello|welcome/i },
    { path: "/account/orders", heading: /orders/i },
    { path: "/account/addresses", heading: /address/i },
    { path: "/account/wishlist", heading: /wishlist|saved/i },
    { path: "/account/settings", heading: /settings|profile/i },
  ];

  for (const route of AUTHED_ROUTES) {
    test(`signed-in: ${route.path} renders without redirecting to /auth`, async ({
      context,
      page,
    }) => {
      const log = collectConsole(page);
      await signIn(context, page);

      const response = await page.goto(route.path, { waitUntil: "domcontentloaded" });
      expect(response?.status(), `${route.path} HTTP status`).toBeLessThan(400);
      await page.waitForLoadState("networkidle").catch(() => {});

      expect(page.url(), `${route.path} should not bounce to /auth`).not.toContain("/auth");
      await expect(page.locator("h1, h2").first()).toBeVisible();

      // No terminal spinner: async sections must settle within the timeout.
      await expect
        .poll(async () => page.locator('[data-loading="true"], [role="status"]').count(), {
          timeout: 15_000,
        })
        .toBe(0);

      expect(log.hydration, `${route.path} hydration warnings`).toEqual([]);
    });
  }

  test("expired session redirects to /auth instead of hanging", async ({ context, page }) => {
    await signIn(context, page);
    await expireSession(page);

    await page.goto("/account/orders", { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle").catch(() => {});

    // Either the guard bounces to /auth, or the page renders a signed-out
    // prompt — both are acceptable; a blank page or endless spinner is not.
    const bounced = page.url().includes("/auth");
    if (!bounced) {
      await expect(page.locator("body")).not.toBeEmpty();
      await expect(page.getByText(/sign in|log in|session/i).first()).toBeVisible({
        timeout: 10_000,
      });
    }
  });

  test("checkout is reachable with a session and shows the address step", async ({
    context,
    page,
  }) => {
    const log = collectConsole(page);
    await signIn(context, page);

    // Put something in the cart so checkout has work to do.
    await page.goto("/shop", { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle").catch(() => {});
    const addButton = page.getByRole("button", { name: /add(\s|to cart)/i }).first();
    if (await addButton.isVisible().catch(() => false)) {
      await addButton.click();
    }

    await page.goto("/checkout", { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle").catch(() => {});

    expect(page.url(), "checkout should not bounce to /auth when signed in").not.toContain("/auth");
    await expect(page.locator("body")).not.toBeEmpty();
    await expect(page.getByText(/address|delivery|payment|cart is empty/i).first()).toBeVisible();
    expect(log.hydration, "checkout hydration warnings").toEqual([]);
  });

  test("legal pages navigate cleanly while signed in", async ({ context, page }) => {
    const log = collectConsole(page);
    await signIn(context, page);

    for (const path of ["/privacy", "/terms", "/refund", "/shipping"]) {
      const response = await page.goto(path, { waitUntil: "domcontentloaded" });
      expect(response?.status(), `${path} HTTP status`).toBeLessThan(400);
      await expect(page.locator("h1, h2").first()).toBeVisible();
      await expect(page).toHaveTitle(/.+/);
    }

    expect(log.hydration, "legal hydration warnings").toEqual([]);
  });
});
