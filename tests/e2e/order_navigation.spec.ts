import { test, expect } from '@playwright/test';

/**
 * These tests focus on navigation and security for orders.
 * Note: E2E tests for authenticated routes usually require session injection.
 * For now, we verify the redirection logic and URL structure.
 */

test.describe('Order Navigation and Security', () => {
  test('unauthorized users are redirected to login from account orders', async ({ page }) => {
    const dummyOrderId = '550e8400-e29b-41d4-a716-446655440000';
    
    // Attempt to access a likely order detail page without being logged in
    await page.goto(`/account/orders/${dummyOrderId}`);
    
    // TanStack Router redirection to /auth for _authenticated routes
    await page.waitForURL(url => url.pathname.includes('/auth'));
    expect(page.url()).toContain('/auth');
  });

  test('unauthorized users are redirected to login from admin orders', async ({ page }) => {
    const dummyOrderId = '550e8400-e29b-41d4-a716-446655440000';
    
    await page.goto(`/admin/orders/${dummyOrderId}`);
    
    // Admin routes use verifyAdminCookie which returns { phase: 'login' } 
    // The AdminGate component then renders a login UI or redirects.
    // We check if the page content indicates a login state or redirects to admin login.
    await page.waitForURL(url => url.pathname.includes('/admin') || url.pathname.includes('/auth'));
    
    // Even if it stays on /admin, the content should be restricted
    const bodyText = await page.innerText('body');
    const isLogin = bodyText.toLowerCase().includes('sign in') || page.url().includes('/auth');
    expect(isLogin).toBeTruthy();
  });
});

