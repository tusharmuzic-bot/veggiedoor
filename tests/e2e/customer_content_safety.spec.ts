import { test, expect } from '@playwright/test';

/**
 * Ensures customer-facing routes never render admin-only instructional blocks,
 * educational resources, or technical code examples related to Open Graph/SEO.
 */
test.describe('Customer Content Safety', () => {
  const customerRoutes = [
    '/account/security',
    '/account/profile',
    '/account/orders',
    '/account/notifications',
    '/account/settings',
    '/account/rewards'
  ];

  const forbiddenTerms = [
    'Preview image (Open Graph)',
    'EDUCATIONAL RESOURCE',
    'WHY IT MATTERS',
    'COMMON MISTAKE',
    'BEST PRACTICES',
    'QUICK EXAMPLE'
  ];

  for (const route of customerRoutes) {
    test(`route ${route} should not contain admin educational content`, async ({ page }) => {
      await page.goto(route);
      
      // Check for forbidden text terms
      for (const term of forbiddenTerms) {
        await expect(page.locator('body')).not.toContainText(term);
      }

      // Check for code blocks that might contain technical OG metadata examples
      const codeBlocks = page.locator('pre, code');
      const count = await codeBlocks.count();
      for (let i = 0; i < count; i++) {
        const text = await codeBlocks.nth(i).innerText();
        expect(text).not.toContain('og:image');
        expect(text).not.toContain('meta property=');
      }
    });
  }

  test('Security & Privacy page layout is clean and functional', async ({ page }) => {
    await page.goto('/account/security');
    
    // Verify basic layout blocks are present and functional
    await expect(page.getByText('Change password')).toBeVisible();
    await expect(page.getByText('Change email')).toBeVisible();
    await expect(page.getByText('Active sessions')).toBeVisible();
    await expect(page.getByText('Data & Privacy')).toBeVisible();
    await expect(page.getByText('Privacy Policy')).toBeVisible();
    await expect(page.queryByText('Your data')).toBeNull();
    await expect(page.queryByText('Download a JSON copy')).toBeNull();
    await expect(page.getByText('Delete account')).toBeVisible();
    await expect(page.getByText('Recent security activity')).toBeVisible();

    // Responsive check: Verify layout doesn't break on small screens
    await page.setViewportSize({ width: 375, height: 667 });
    await expect(page.getByText('Security & privacy')).toBeVisible();
    
    // Verify inputs are interactive
    const passwordInput = page.getByPlaceholder('New password (min 8)');
    await passwordInput.fill('test-password-123');
    await expect(passwordInput).toHaveValue('test-password-123');
  });
});
