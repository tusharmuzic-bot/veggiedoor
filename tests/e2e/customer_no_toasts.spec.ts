import { expect, test } from "@playwright/test";

const toastUi = '[data-sonner-toaster], [data-sonner-toast]';

async function expectNoFloatingToast(page: import("@playwright/test").Page) {
  await expect(page.locator(toastUi)).toHaveCount(0);
}

for (const viewport of [
  { name: "desktop", width: 1280, height: 900 },
  { name: "mobile", width: 390, height: 844 },
]) {
  test(`customer actions never mount floating toasts on ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/shop");

    const add = page.getByRole("button", { name: /^add$/i }).first();
    await expect(add).toBeVisible();
    await add.click();
    await expectNoFloatingToast(page);

    await page.goto("/cart");
    await expect(page.getByRole("heading", { name: "Order summary" })).toBeVisible();

    const coupon = page.getByPlaceholder("Coupon code");
    await coupon.fill("FRESH10");
    await page.getByRole("button", { name: "Apply", exact: true }).click();
    await expectNoFloatingToast(page);

    const removeCoupon = page.getByRole("button", { name: "Remove", exact: true });
    if (await removeCoupon.isVisible()) await removeCoupon.click();
    await expectNoFloatingToast(page);

    await page.getByRole("button", { name: "Clear basket" }).click();
    await expectNoFloatingToast(page);
  });
}