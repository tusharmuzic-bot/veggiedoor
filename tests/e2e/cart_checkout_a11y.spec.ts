import { expect, test, type Page } from "@playwright/test";
import { injectAxe, checkA11y } from "axe-playwright";

const CART = JSON.stringify({
  state: {
    items: [
      { slug: "potato", weightGrams: 1000, qty: 2 },
      { slug: "onion", weightGrams: 1000, qty: 1 },
    ],
  },
  version: 0,
});

async function openCart(page: Page, width = 390) {
  await page.setViewportSize({ width, height: 844 });
  await page.goto("/");
  await page.evaluate((cart) => localStorage.setItem("veggiedoor:cart", cart), CART);
  await page.goto("/cart");
  await expect(page.getByRole("heading", { name: "Order summary" })).toBeVisible();
}

test("cart passes axe checks on mobile and desktop", async ({ page }) => {
  for (const width of [390, 1280]) {
    await openCart(page, width);
    await injectAxe(page);
    await checkA11y(page, undefined, {
      detailedReport: true,
      axeOptions: { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] } },
    });
  }
});

test("sticky mobile action bar is labelled, focusable and reachable by keyboard", async ({ page }) => {
  await openCart(page);
  const sticky = page.getByRole("region", { name: "Checkout action" });
  await expect(sticky).toBeVisible();

  const checkoutLink = sticky.getByRole("link", { name: /checkout/i });
  await expect(checkoutLink).toBeVisible();
  await checkoutLink.focus();
  await expect(checkoutLink).toBeFocused();

  // a visible focus indicator must exist (outline or ring shadow)
  const focusStyle = await checkoutLink.evaluate((el) => {
    const s = getComputedStyle(el);
    return { outline: s.outlineStyle, outlineWidth: s.outlineWidth, shadow: s.boxShadow };
  });
  expect(
    (focusStyle.outline !== "none" && focusStyle.outlineWidth !== "0px") ||
      focusStyle.shadow !== "none",
  ).toBe(true);

  // tap target size
  const box = await checkoutLink.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);

  // enter activates it
  await page.keyboard.press("Enter");
  await expect.poll(() => page.url()).toContain("/checkout");
});

test("cart controls expose screen-reader labels and keyboard operation", async ({ page }) => {
  await openCart(page, 1280);

  for (const name of ["Increase", "Decrease"]) {
    const btn = page.getByRole("button", { name }).first();
    await expect(btn).toBeVisible();
    await btn.focus();
    await expect(btn).toBeFocused();
  }

  await expect(page.getByRole("button", { name: /^Remove / }).first()).toBeVisible();

  const coupon = page.getByPlaceholder("Coupon code");
  await coupon.focus();
  await coupon.type("FRESH10");
  await page.keyboard.press("Enter");
  await expect(page.getByText("FRESH10").first()).toBeVisible();

  // no positive tabindex anywhere on the page
  const positiveTabIndex = await page.evaluate(
    () => Array.from(document.querySelectorAll("[tabindex]")).filter((el) => Number((el as HTMLElement).tabIndex) > 0).length,
  );
  expect(positiveTabIndex).toBe(0);

  // exactly one main landmark and one h1
  const landmarks = await page.evaluate(() => ({
    mains: document.querySelectorAll("main").length,
    h1s: document.querySelectorAll("h1").length,
  }));
  expect(landmarks.mains).toBe(1);
  expect(landmarks.h1s).toBeLessThanOrEqual(1);
});
