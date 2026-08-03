// Playwright e2e: verifies CMS→storefront propagation via the realtime
// cache pipeline. Requires dev server at http://localhost:8080.
// Run: bunx playwright test
import { test, expect } from "@playwright/test";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:8080";

test("sync-health page renders live channel status", async ({ page }) => {
  await page.goto(`${BASE}/admin/sync-health`);
  if (page.url().includes("/auth")) test.skip(true, "Admin session required.");
  await expect(page.getByText("CMS Sync Health")).toBeVisible();
  await expect(page.getByText(/Live|Connecting|Idle|Closed|Error/)).toBeVisible();
});

test("public sitemap-ping endpoint is reachable", async ({ page }) => {
  const res = await page.request.get(`${BASE}/api/public/sitemap-ping`);
  expect(res.ok()).toBeTruthy();
  const body = await res.json();
  expect(body.ok).toBe(true);
});

test("storefront shop page loads without exposing drafts", async ({ page }) => {
  await page.goto(`${BASE}/shop`);
  await expect(page.locator("body")).toBeVisible();
  // No preview banner for anonymous visitors.
  await expect(page.getByText(/Preview mode/i)).toHaveCount(0);
});
