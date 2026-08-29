import { expect, test, type Page } from "@playwright/test";

const CART = JSON.stringify({
  state: { items: [{ slug: "potato", weightGrams: 1000, qty: 1 }] },
  version: 0,
});

function toNumber(text: string | null): number {
  return Number((text ?? "").replace(/[^\d.]/g, ""));
}

async function readSummary(page: Page) {
  return page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll("main div.flex.items-center.justify-between"));
    const map: Record<string, number> = {};
    for (const row of rows) {
      const label = row.children[0]?.textContent?.trim() ?? "";
      const value = row.children[1]?.textContent?.trim() ?? "";
      const num = Number(value.replace(/[^\d.]/g, ""));
      if (!label || Number.isNaN(num)) continue;
      if (/^Subtotal/.test(label)) map.subtotal = num;
      else if (/^Delivery/i.test(label)) map.delivery = num;
      else if (/^Platform/i.test(label)) map.platformFee = num;
      else if (/^(Taxes|GST)/i.test(label)) map.taxes = num;
      else if (/^Coupon/i.test(label)) map.discount = num;
      else if (/^Total$/i.test(label)) map.total = num;
    }
    return map;
  });
}

async function openCart(page: Page) {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/");
  await page.evaluate((cart) => {
    localStorage.setItem("veggiedoor:cart", cart);
    localStorage.removeItem("veggiedoor:coupon");
  }, CART);
  await page.goto("/cart");
  await expect(page.getByRole("heading", { name: "Order summary" })).toBeVisible();
}

function expectConsistent(t: Record<string, number>) {
  const discount = t.discount ?? 0;
  expect(t.subtotal).toBeGreaterThan(0);
  expect(t.delivery).toBe(t.subtotal >= 499 ? 0 : 39);
  expect(t.platformFee).toBe(9);
  expect(Math.abs(t.taxes - Math.round(t.subtotal * 0.05))).toBeLessThanOrEqual(1);
  expect(Math.abs(t.total - (t.subtotal + t.delivery + t.platformFee + t.taxes - discount))).toBeLessThanOrEqual(1);
}

test("summary totals recompute for quantity, variant and coupon changes", async ({ page }) => {
  await openCart(page);

  const initial = await readSummary(page);
  expectConsistent(initial);

  // 1. quantity change
  await page.getByRole("button", { name: "Increase" }).first().click();
  await expect
    .poll(async () => (await readSummary(page)).subtotal)
    .toBeGreaterThan(initial.subtotal);
  const afterQty = await readSummary(page);
  expectConsistent(afterQty);
  expect(afterQty.subtotal).toBeCloseTo(initial.subtotal * 2, 0);

  // 2. weight variant change (first line, pick a different variant chip)
  const variants = page.locator("main button", { hasText: /^(250 g|500 g|1 kg|2 kg)$/ });
  const variantCount = await variants.count();
  if (variantCount > 1) {
    const label = await variants.nth(0).textContent();
    const target = label?.trim() === "1 kg" ? variants.nth(0) : variants.nth(1);
    const before = (await readSummary(page)).subtotal;
    await target.click();
    await expect.poll(async () => (await readSummary(page)).subtotal).not.toBe(before);
    expectConsistent(await readSummary(page));
  }

  // 3. apply coupon
  const beforeCoupon = await readSummary(page);
  await page.getByPlaceholder("Coupon code").fill("FRESH10");
  await page.getByRole("button", { name: /^apply$/i }).click();
  await expect(page.getByText("FRESH10").first()).toBeVisible();
  await expect.poll(async () => (await readSummary(page)).total).toBeLessThan(beforeCoupon.total);
  const withCoupon = await readSummary(page);
  expectConsistent(withCoupon);
  expect(Math.abs(withCoupon.discount - Math.round(withCoupon.subtotal * 0.1))).toBeLessThanOrEqual(1);

  // 4. remove coupon → totals return to the pre-coupon value
  await page.getByRole("button", { name: /remove/i }).first().click();
  await expect.poll(async () => (await readSummary(page)).total).toBe(beforeCoupon.total);
  expectConsistent(await readSummary(page));
});

test("sticky mobile payable total mirrors the summary total", async ({ page }) => {
  await openCart(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const summary = await readSummary(page);
  const sticky = page.getByRole("region", { name: "Checkout action" });
  await expect(sticky).toBeVisible();
  const stickyTotal = toNumber(await sticky.locator("p").nth(1).textContent());
  expect(stickyTotal).toBe(summary.total);

  await page.getByRole("button", { name: "Increase" }).first().click();
  await expect
    .poll(async () => toNumber(await sticky.locator("p").nth(1).textContent()))
    .toBe((await readSummary(page)).total);
});
