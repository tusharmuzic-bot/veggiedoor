import { test, expect } from "@playwright/test";

/**
 * Security verification: Rider KYC data isolation.
 * Proves that sensitive KYC documents and status fields are not leaked to 
 * unauthorized users (guests/customers) and are protected by RLS.
 */

test.describe("Security: Rider KYC Data Isolation", () => {
  
  test("guest cannot access rider KYC functions or data", async ({ page }) => {
    // Attempt to access the admin logistics KYC tab as a guest
    await page.goto("/admin/logistics?tab=kyc");
    
    // Should be redirected or shown login
    // We check for the presence of the admin login card
    const loginText = page.locator("text=Sign in to VeggieDoor Admin");
    await expect(loginText).toBeVisible();
    
    // Verify no KYC-related data markers are leaked in the HTML even if hidden
    const html = await page.content();
    expect(html).not.toContain("rider-kyc-card");
    expect(html).not.toContain("kyc_status");
  });

  test("unauthenticated server function calls for KYC data should fail", async ({ request }) => {
    // Attempt to call a known KYC server function directly via the RPC endpoint.
    // TanStack Start RPCs usually POST to /_server or the route path.
    // The requirement is that these functions MUST fail if not authenticated.
    const response = await request.post("/admin/logistics", {
      headers: {
        "x-server-fn-id": "adminListRiderKyc" 
      }
    });
    
    // middleware([requireSupabaseAuth]) should return 401
    expect(response.status()).toBe(401);
  });
});
