// Regression: the /admin/sync-health page previously triggered React error
// #185 because `useSyncExternalStore`'s `getSnapshot` returned a new object
// every call. This test asserts the page renders and no #185 fires.
import { test, expect } from "@playwright/test";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:8080";

test("admin sync-health: renders without React error #185", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.goto(`${BASE}/admin/sync-health`, { waitUntil: "domcontentloaded" });
  // Let the widget subscribe, run its refetch interval, and settle.
  await page.waitForTimeout(3000);

  const rootVisible = await page.locator("#root, body > div").first().isVisible();
  expect(rootVisible).toBe(true);

  const has185 = errors.some((e) =>
    /Minified React error #185|Maximum update depth exceeded/i.test(e),
  );
  expect(
    has185,
    `React error #185 detected on /admin/sync-health. Console errors:\n${errors.join("\n")}`,
  ).toBe(false);

  // If the auth gate let us in, the page shell should render its testid.
  const shell = page.getByTestId("admin-sync-health");
  if (await shell.count()) {
    await expect(shell.first()).toBeVisible();
    await expect(page.getByTestId("render-loop-metrics").first()).toBeVisible();
  }
});
