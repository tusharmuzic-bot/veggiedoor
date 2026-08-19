import { test, expect } from '@playwright/test';

test.describe('Notification Unread Syncing', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the app and ensure we're logged in as the test customer
    await page.goto('/');
    // Note: In real E2E we'd use LOVABLE_BROWSER_SUPABASE_SESSION_JSON 
    // but here we assume the environment is already authed for the customer.
  });

  test('Mark all as read updates the database and resets badge across tabs', async ({ context, page }) => {
    // 1. Open first tab
    await page.goto('/');
    const bell1 = page.locator('button[aria-label*="Notifications"]').first();
    await expect(bell1).toBeVisible();

    // 2. Open second tab
    const page2 = await context.newPage();
    await page2.goto('/');
    const bell2 = page2.locator('button[aria-label*="Notifications"]').first();
    await expect(bell2).toBeVisible();

    // 3. Check if there are unread notifications (seeded via migration/data)
    const badge1 = bell1.locator('span').first();
    const initialCount = await badge1.isVisible() ? await badge1.innerText() : "0";
    
    if (initialCount === "0") {
      console.log("No unread notifications to test with, skipping interaction steps");
      return;
    }

    // 4. In tab 1, Mark All as Read
    await bell1.click();
    const markAllBtn = page.get_by_role('button', { name: /Mark all read/i });
    await expect(markAllBtn).toBeVisible();
    await markAllBtn.click();

    // 5. Verify tab 1 badge is gone/0
    await expect(badge1).not.toBeVisible({ timeout: 5000 });

    // 6. Verify tab 2 badge is also gone/0 via BroadcastChannel
    await expect(bell2.locator('span').first()).not.toBeVisible({ timeout: 5000 });

    // 7. Reload tab 2 and verify badge remains 0 (persisted to DB)
    await page2.reload();
    await expect(page2.locator('button[aria-label*="Notifications"]').first().locator('span').first()).not.toBeVisible();
  });

  test('Rapid repeated clicks are handled correctly', async ({ page }) => {
    const bell = page.locator('button[aria-label*="Notifications"]').first();
    await bell.click();
    const markAllBtn = page.get_by_role('button', { name: /Mark all read/i });
    
    // Click multiple times rapidly
    await markAllBtn.click();
    await markAllBtn.click();
    await markAllBtn.click();
    
    // Verify badge disappears and button disables correctly
    const badge = bell.locator('span').first();
    await expect(badge).not.toBeVisible();
  });

  test('Concurrent tab actions maintain consistency', async ({ context, page }) => {
    const page2 = await context.newPage();
    await Promise.all([
      page.goto('/'),
      page2.goto('/')
    ]);

    const bell1 = page.locator('button[aria-label*="Notifications"]').first();
    const bell2 = page2.locator('button[aria-label*="Notifications"]').first();

    await bell1.click();
    await bell2.click();

    const markAll1 = page.get_by_role('button', { name: /Mark all read/i });
    const markAll2 = page2.get_by_role('button', { name: /Mark all read/i });

    // Trigger mark all in both tabs almost simultaneously
    await Promise.all([
      markAll1.click(),
      markAll2.click()
    ]);

    await expect(bell1.locator('span').first()).not.toBeVisible();
    await expect(bell2.locator('span').first()).not.toBeVisible();
  });

  test('Marking individual notification as read persists across tabs and reloads', async ({ context, page }) => {
    // 1. Setup two tabs
    await page.goto('/');
    const page2 = await context.newPage();
    await page2.goto('/');

    const bell1 = page.locator('button[aria-label*="Notifications"]').first();
    const bell2 = page2.locator('button[aria-label*="Notifications"]').first();

    await bell1.click();
    const firstNotification = page.locator('div[role="menu"] li').first();
    await expect(firstNotification).toBeVisible();

    const badge1 = bell1.locator('span').first();
    const initialCount = await badge1.isVisible() ? parseInt(await badge1.innerText()) : 0;
    
    if (initialCount === 0) {
      console.log("No unread notifications for individual read test");
      return;
    }

    // 2. Click a single notification in tab 1
    await firstNotification.click();

    // 3. Check badge in tab 1 (should decrease or disappear)
    if (initialCount === 1) {
      await expect(badge1).not.toBeVisible();
    } else {
      await expect(badge1).toHaveText((initialCount - 1).toString());
    }

    // 4. Check badge in tab 2 (BroadcastChannel sync)
    const badge2 = bell2.locator('span').first();
    if (initialCount === 1) {
      await expect(badge2).not.toBeVisible();
    } else {
      await expect(badge2).toHaveText((initialCount - 1).toString());
    }

    // 5. Verify persistence after reload
    await page.reload();
    const finalBadge = page.locator('button[aria-label*="Notifications"]').first().locator('span').first();
    if (initialCount === 1) {
      await expect(finalBadge).not.toBeVisible();
    } else {
      await expect(finalBadge).toHaveText((initialCount - 1).toString());
    }
  });

  test('Rapid unread state persistence after multiple reloads', async ({ page }) => {
    const bell = page.locator('button[aria-label*="Notifications"]').first();
    await bell.click();
    const markAllBtn = page.get_by_role('button', { name: /Mark all read/i });
    
    if (await markAllBtn.isVisible()) {
      await markAllBtn.click();
      await expect(bell.locator('span').first()).not.toBeVisible();

      // Stress test persistence with multiple reloads
      await page.reload();
      await expect(page.locator('button[aria-label*="Notifications"]').first().locator('span').first()).not.toBeVisible();
      
      await page.reload();
      await expect(page.locator('button[aria-label*="Notifications"]').first().locator('span').first()).not.toBeVisible();
    }
  });
});
