import { test, expect, type Page } from "@playwright/test";

/**
 * Every product/category image must actually decode in the browser.
 * We assert on `naturalWidth`, not on the presence of a src, because a
 * broken URL still renders an <img> element.
 */
async function collectBrokenImages(page: Page): Promise<string[]> {
  await page.waitForLoadState("networkidle");
  // Nudge lazy images into view.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 800) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(1200);
  return page.evaluate(() =>
    Array.from(document.images)
      .filter((img) => img.getAttribute("src") && !img.complete)
      .concat(Array.from(document.images).filter((img) => img.complete && img.naturalWidth === 0))
      .map((img) => img.currentSrc || img.src),
  );
}

const SURFACES = [
  { name: "home", path: "/" },
  { name: "shop", path: "/shop" },
  { name: "category", path: "/category/tomatoes" },
  { name: "search results", path: "/shop?q=tomato" },
];

for (const surface of SURFACES) {
  test(`no broken images on ${surface.name}`, async ({ page }) => {
    await page.goto(surface.path);
    const broken = await collectBrokenImages(page);
    expect(broken, `Broken images on ${surface.path}:\n${broken.join("\n")}`).toEqual([]);
  });
}

test("product detail, cart and checkout images load", async ({ page }) => {
  await page.goto("/shop");
  await page.waitForLoadState("networkidle");

  const firstCard = page.locator('[data-image-entity="product"]').first();
  await expect(firstCard).toBeVisible();
  await firstCard.click();
  await page.waitForLoadState("networkidle");
  expect(await collectBrokenImages(page)).toEqual([]);

  const addToCart = page.getByRole("button", { name: /add to (basket|cart)/i }).first();
  if (await addToCart.count()) {
    await addToCart.click();
    await page.waitForTimeout(600);
    expect(await collectBrokenImages(page)).toEqual([]);
  }

  await page.goto("/checkout");
  await page.waitForLoadState("networkidle");
  expect(await collectBrokenImages(page)).toEqual([]);
});
