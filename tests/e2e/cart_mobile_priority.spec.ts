import { expect, test, type Page } from "@playwright/test";

const CART = JSON.stringify({
  state: {
    items: [
      { slug: "potato", weightGrams: 1000, qty: 2 },
      { slug: "onion", weightGrams: 1000, qty: 1 },
    ],
  },
  version: 0,
});

const MOBILE_WIDTHS = [320, 360, 375, 390, 414, 430, 768];

async function openCart(page: Page, width: number) {
  await page.setViewportSize({ width, height: 844 });
  await page.goto("/");
  await page.evaluate((cart) => localStorage.setItem("veggiedoor:cart", cart), CART);
  await page.goto("/cart");
  await expect(page.getByRole("heading", { name: "Order summary" })).toBeVisible();
}

test.describe("cart mobile priority", () => {
  for (const width of MOBILE_WIDTHS) {
    test(`recommendations render last at ${width}px`, async ({ page }) => {
      await openCart(page, width);

      const order = await page.evaluate(() => {
        const bottomOf = (el: Element | null) =>
          el ? el.getBoundingClientRect().bottom + window.scrollY : -1;
        const topOf = (el: Element | null) =>
          el ? el.getBoundingClientRect().top + window.scrollY : -1;
        const summary = Array.from(document.querySelectorAll("h2")).find(
          (n) => n.textContent?.trim() === "Order summary",
        );
        const recs = document.getElementById("cart-recommendations-title");
        const recsSection = recs?.closest("section") ?? null;
        // every non-recommendation section must end above the recommendations block
        const sections = Array.from(document.querySelectorAll("main section")).filter(
          (s) => s !== recsSection,
        );
        return {
          summaryTop: topOf(summary ?? null),
          recsTop: topOf(recs),
          lastOtherSectionBottom: Math.max(...sections.map((s) => bottomOf(s)), -1),
          overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        };
      });

      expect(order.overflow).toBe(false);
      expect(order.recsTop).toBeGreaterThan(order.summaryTop);
      expect(order.recsTop).toBeGreaterThanOrEqual(order.lastOtherSectionBottom - 2);
    });
  }

  test("sticky checkout bar never overlaps the coupon field while typing", async ({ page }) => {
    await openCart(page, 390);
    const sticky = page.getByRole("region", { name: "Checkout action" });
    await expect(sticky).toBeVisible();

    const input = page.getByPlaceholder("Coupon code");
    await input.scrollIntoViewIfNeeded();
    await input.click();
    await input.type("FRESH10", { delay: 40 });

    const overlap = await page.evaluate(() => {
      const bar = document.querySelector('[aria-label="Checkout action"]');
      const field = document.activeElement as HTMLElement | null;
      if (!bar || !field) return null;
      const b = bar.getBoundingClientRect();
      const f = field.getBoundingClientRect();
      const intersects = !(f.bottom <= b.top || f.top >= b.bottom || f.right <= b.left || f.left >= b.right);
      return { intersects, fieldVisible: f.top >= 0 && f.bottom <= window.innerHeight };
    });

    expect(overlap).not.toBeNull();
    expect(overlap!.intersects).toBe(false);
    expect(overlap!.fieldVisible).toBe(true);
    await expect(input).toBeFocused();
  });
});
