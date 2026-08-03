import { test, expect } from "@playwright/test";

// Runtime check: visiting any /admin URL must never render storefront chrome
// (Header, Footer, MobileBottomNav, AnnouncementBar). Complements the
// static import guard in scripts/check-admin-imports.mjs.
//
// Runs unauthenticated \u2014 the admin login screen is one of the valid
// renders. The invariant is "no storefront chrome, and either an admin
// shell or the admin login screen is present".

const ADMIN_PATHS = ["/admin", "/admin/products", "/admin/orders", "/admin/settings"];

for (const path of ADMIN_PATHS) {
  test(`no storefront chrome on ${path}`, async ({ page }) => {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    // Give client hydration a moment; admin uses ssr:false-style boot.
    await page.waitForLoadState("networkidle").catch(() => {
      /* best-effort */
    });

    // Absence: no storefront chrome markers.
    await expect(page.locator("[data-storefront-chrome]")).toHaveCount(0);

    // Presence: either the admin shell rendered or the dedicated admin login screen.
    const shellOrLogin = await page.locator("[data-admin-shell], [data-admin-login]").count();
    expect(shellOrLogin).toBeGreaterThan(0);

    // Sanity: the storefront <Header /> mounts nav-region role "primary".
    // Assert it is NOT present under /admin.
    await expect(page.getByRole("navigation", { name: "Primary" })).toHaveCount(0);
  });
}
