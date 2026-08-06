import { test, expect } from "@playwright/test";
import json from "node:fs";
import os from "node:os";

/**
 * Regression test for the focus-trap bug.
 * 
 * Verifies that typing in the address form doesn't cause focus loss.
 * This ensures the fix in src/hooks/use-focus-trap.ts (using refs for handlers)
 * remains stable.
 */

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:8080";

test.describe("Focus Trap Stability", () => {
  test("typing in address form keeps focus in the input", async ({ page, context }) => {
    const storageKey = process.env.LOVABLE_BROWSER_SUPABASE_STORAGE_KEY;
    const sessionJson = process.env.LOVABLE_BROWSER_SUPABASE_SESSION_JSON;
    const cookiesJson = process.env.LOVABLE_BROWSER_SUPABASE_COOKIES_JSON;

    if (cookiesJson) {
      const cookies = JSON.parse(cookiesJson);
      for (const c of cookies) c.url = BASE_URL;
      await context.addCookies(cookies);
    }

    await page.goto(BASE_URL);
    if (storageKey && sessionJson) {
      await page.evaluate(
        ([key, val]) => window.localStorage.setItem(key, val),
        [storageKey, sessionJson]
      );
    }

    // 1. Navigate to addresses
    await page.goto(`${BASE_URL}/account/addresses`);
    
    // 2. Open "New address" modal
    await page.getByRole("button", { name: /new address/i }).click();
    
    // 3. Find an input (e.g., Recipient name)
    const input = page.getByLabel(/recipient name/i).first();
    await expect(input).toBeVisible();
    
    // 4. Focus it
    await input.focus();
    
    // 5. Type multiple characters and verify focus persists on EVERY keystroke
    const textToType = "John Doe";
    for (const char of textToType) {
      await page.keyboard.type(char);
      
      // The bug was that focus would jump back to the close button (aria-label="Close")
      // because the trap effect re-ran on every render.
      const activeElementId = await page.evaluate(() => {
        const el = document.activeElement;
        return {
          tagName: el?.tagName,
          label: el?.getAttribute("aria-label"),
          placeholder: el?.getAttribute("placeholder"),
          value: (el as HTMLInputElement)?.value
        };
      });
      
      expect(activeElementId.tagName).toBe("INPUT");
      expect(activeElementId.label).not.toBe("Close");
    }

    // Final check: input should contain the full typed text
    await expect(input).toHaveValue(textToType);
  });
});
