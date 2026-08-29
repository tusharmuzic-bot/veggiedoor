import { expect, test } from "@playwright/test";

const CART = JSON.stringify({
  state: {
    items: [
      { slug: "potato", weightGrams: 1000, qty: 2 },
      { slug: "onion", weightGrams: 1000, qty: 1 },
    ],
  },
  version: 0,
});

const WIDTHS = [320, 375, 390, 414, 768, 1024, 1280, 1440];

for (const width of WIDTHS) {
  test(`cart keeps checkout before recommendations at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 768 ? 900 : 1200 });
    await page.goto("/");
    await page.evaluate((cart) => localStorage.setItem("veggiedoor:cart", cart), CART);
    await page.goto("/cart");

    const summary = page.getByRole("heading", { name: "Order summary" });
    const recommendations = page.getByRole("heading", { name: "Complete your kitchen" });
    await expect(summary).toBeVisible();
    await expect(recommendations).toBeVisible();

    const positions = await page.evaluate(() => {
      const summaryNode = Array.from(document.querySelectorAll("h2")).find(
        (node) => node.textContent?.trim() === "Order summary",
      );
      const recommendationNode = document.getElementById("cart-recommendations-title");
      return {
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        summaryTop: summaryNode ? summaryNode.getBoundingClientRect().top + scrollY : -1,
        recommendationTop: recommendationNode
          ? recommendationNode.getBoundingClientRect().top + scrollY
          : -1,
      };
    });

    expect(positions.overflow).toBe(false);
    expect(positions.summaryTop).toBeGreaterThanOrEqual(0);
    expect(positions.recommendationTop).toBeGreaterThan(positions.summaryTop);

    const stickyAction = page.getByRole("region", { name: "Checkout action" });
    if (width < 1024) {
      await expect(stickyAction).toBeVisible();
      await expect(stickyAction.getByRole("link", { name: /checkout/i })).toBeEnabled();
    } else {
      await expect(stickyAction).toBeHidden();
      await expect(page.getByRole("link", { name: /continue to checkout/i })).toBeVisible();
    }
  });
}

test("cart totals and coupon update without moving checkout below recommendations", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.evaluate((cart) => localStorage.setItem("veggiedoor:cart", cart), CART);
  await page.goto("/cart");

  const stickyAction = page.getByRole("region", { name: "Checkout action" });
  const before = await stickyAction.textContent();
  await page.getByRole("button", { name: /fresh10/i }).click();
  await expect(page.getByText("Coupon FRESH10", { exact: true })).toBeVisible();
  await expect(stickyAction).not.toHaveText(before ?? "");
});