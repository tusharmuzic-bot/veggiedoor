import { expect, test, type Page } from "@playwright/test";

/**
 * Screenshot + geometry assertions: while typing on mobile, the sticky
 * checkout action bar must never cover an input the user is editing.
 */
const CART = JSON.stringify({
  state: { items: [{ slug: "potato", weightGrams: 1000, qty: 2 }] },
  version: 0,
});

const WIDTHS = [320, 375, 390, 430];

async function openCart(page: Page, width: number) {
  await page.setViewportSize({ width, height: 780 });
  await page.goto("/");
  await page.evaluate((cart) => localStorage.setItem("veggiedoor:cart", cart), CART);
  await page.goto("/cart");
  await expect(page.getByRole("heading", { name: "Order summary" })).toBeVisible();
}

async function overlapReport(page: Page) {
  return page.evaluate(() => {
    const bar = document.querySelector('[aria-label="Checkout action"]');
    const barRect = bar?.getBoundingClientRect() ?? null;
    const inputs = Array.from(
      document.querySelectorAll<HTMLElement>("main input, main textarea, main select"),
    );
    const covered = inputs
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.height > 0 && r.top < window.innerHeight && r.bottom > 0)
      .filter(({ r }) => {
        if (!barRect) return false;
        return !(
          r.bottom <= barRect.top ||
          r.top >= barRect.bottom ||
          r.right <= barRect.left ||
          r.left >= barRect.right
        );
      })
      .map(({ el }) => el.getAttribute("placeholder") ?? el.getAttribute("name") ?? el.tagName);
    return { hasBar: !!barRect, covered };
  });
}

test.describe("sticky checkout bar never covers inputs", () => {
  for (const width of WIDTHS) {
    test(`coupon field stays clear while typing at ${width}px`, async ({ page }, testInfo) => {
      await openCart(page, width);

      const input = page.getByPlaceholder("Coupon code");
      await input.scrollIntoViewIfNeeded();
      await input.click();
      await input.pressSequentially("FRESH10", { delay: 40 });

      const report = await overlapReport(page);
      const shot = await page.screenshot();
      await testInfo.attach(`cart-typing-${width}`, { body: shot, contentType: "image/png" });

      expect(report.hasBar).toBe(true);
      expect(report.covered).toEqual([]);
      await expect(input).toBeFocused();
      // Visual regression baseline for the sticky bar itself.
      await expect(page.getByRole("region", { name: "Checkout action" })).toHaveScreenshot(
        `sticky-bar-${width}.png`,
        { maxDiffPixelRatio: 0.05 },
      );
    });
  }
});
