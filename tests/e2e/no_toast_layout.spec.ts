import { expect, test, type Page } from "@playwright/test";

const viewports = [
  { name: "desktop", width: 1280, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];

/**
 * Returns any fixed/sticky overlay that sits in the bottom notification area
 * and is not part of the intentional storefront chrome (mobile nav, sticky
 * checkout bars).
 */
async function leftoverBottomOverlays(page: Page) {
  return page.evaluate(() => {
    const allowed = ["nav", "footer", "header", "dialog"];
    const results: string[] = [];
    for (const el of Array.from(document.body.querySelectorAll<HTMLElement>("*"))) {
      const cs = getComputedStyle(el);
      if (cs.position !== "fixed" && cs.position !== "sticky") continue;
      if (cs.visibility === "hidden" || cs.display === "none") continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      // only inspect the bottom band where toasts used to live
      if (r.bottom < window.innerHeight - 200) continue;
      const tag = el.tagName.toLowerCase();
      if (allowed.includes(tag) || el.closest("nav,footer,header,dialog,[data-sticky-bar]")) continue;
      if (el.hasAttribute("aria-hidden")) continue;
      results.push(`${tag}.${el.className?.toString().slice(0, 60)}`);
    }
    return results;
  });
}

for (const vp of viewports) {
  test(`no leftover bottom notification space or overlay on ${vp.name}`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.goto("/shop");
    await page.waitForLoadState("domcontentloaded");

    await expect(page.locator("[data-sonner-toaster], [data-sonner-toast]")).toHaveCount(0);
    expect(await leftoverBottomOverlays(page)).toEqual([]);

    // The bottom-centre region must not be blocked by an invisible container.
    const blocking = await page.evaluate(() => {
      const x = window.innerWidth / 2;
      const y = window.innerHeight - 24;
      const el = document.elementFromPoint(x, y) as HTMLElement | null;
      if (!el) return null;
      const hit = el.closest("[data-sonner-toaster],[data-sonner-toast]");
      return hit ? hit.tagName : null;
    });
    expect(blocking).toBeNull();

    await page.screenshot({ path: `tests/e2e/screenshots/no_toast_${vp.name}.png` });
  });
}

async function expectInlineNotFloating(page: Page, locator: ReturnType<Page["locator"]>) {
  await expect(locator).toBeVisible();
  await expect(locator).not.toHaveText("");
  const position = await locator.evaluate((el) => getComputedStyle(el).position);
  expect(["static", "relative"]).toContain(position);
  await expect(page.locator("[data-sonner-toaster], [data-sonner-toast]")).toHaveCount(0);
}

test("failed newsletter subscribe shows an inline message, never a floating toast", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  // Force the subscribe call to fail so the failure path is deterministic.
  await page.route("**/*newsletter*", (route) => route.abort());

  const email = page.getByPlaceholder("Enter email for weekly picks").first();
  await email.scrollIntoViewIfNeeded();
  await email.fill("broken@example.com");
  await page.getByRole("button", { name: "Subscribe", exact: true }).first().click();

  await expectInlineNotFloating(page, page.getByTestId("newsletter-status"));
  await expect(page.getByTestId("newsletter-status")).toHaveAttribute("role", "alert");
});

test("invalid coupon shows an inline error with no floating toast", async ({ page }) => {
  await page.goto("/shop");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /^add$/i }).first().click();
  await page.goto("/cart");

  const coupon = page.getByPlaceholder("Coupon code");
  if (!(await coupon.isVisible().catch(() => false))) {
    test.skip(true, "cart is empty in this environment");
  }
  await coupon.fill("NOT-A-REAL-CODE");
  await page.getByRole("button", { name: "Apply", exact: true }).click();

  await expectInlineNotFloating(page, page.locator('[role="alert"]').first());
});
