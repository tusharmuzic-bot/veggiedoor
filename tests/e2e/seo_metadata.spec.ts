import { test, expect } from '@playwright/test';

test.describe('SEO Metadata Verification', () => {
  test('homepage has correct meta tags and absolute OG image', async ({ page }) => {
    await page.goto('/');

    // Check Title
    await expect(page).toHaveTitle(/VeggieDoor/);

    // Check Meta Description
    const description = page.locator('meta[name="description"]');
    await expect(description).toHaveAttribute('content', /fresh/i);

    // Check OG Tags
    const ogTitle = page.locator('meta[property="og:title"]');
    await expect(ogTitle).toBeAttached();
    
    const ogImage = page.locator('meta[property="og:image"]');
    const ogImageUrl = await ogImage.getAttribute('content');
    expect(ogImageUrl).toContain('http');
    expect(ogImageUrl).toContain('/og-image.png');
    expect(ogImageUrl).toContain('v='); // Check for versioning

    // Check Twitter Tags
    const twitterCard = page.locator('meta[name="twitter:card"]');
    await expect(twitterCard).toHaveAttribute('content', 'summary_large_image');
    
    const twitterImage = page.locator('meta[name="twitter:image"]');
    await expect(twitterImage).toHaveAttribute('content', ogImageUrl!);

    // Check Canonical
    const canonical = page.locator('link[rel="canonical"]');
    const canonicalHref = await canonical.getAttribute('href');
    expect(canonicalHref).toContain('http');
  });

  test('shop page has correct overrides', async ({ page }) => {
    await page.goto('/shop');
    
    const ogTitle = page.locator('meta[property="og:title"]');
    await expect(ogTitle).toHaveAttribute('content', /Shop/i);
    
    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical).toHaveAttribute('href', /.*\/shop/);
  });
});
