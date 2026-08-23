import asyncio
from pathlib import Path
from playwright.async_api import async_playwright
import os

SCREENSHOTS = Path("/tmp/browser/kyc_security/screenshots")
SCREENSHOTS.mkdir(parents=True, exist_ok=True)

async def main():
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 1280, "height": 1800})
        page = await context.new_page()

        print("Testing guest access to /admin/logistics?tab=kyc...")
        await page.goto("http://localhost:8080/admin/logistics?tab=kyc", wait_until="domcontentloaded")
        await page.wait_for_load_state("networkidle")
        await page.screenshot(path=str(SCREENSHOTS / "1_guest_admin.png"))
        
        # Verify redirect or login prompt
        body_text = await page.inner_text("body")
        is_login = "sign in" in body_text.lower() or "login" in page.url.lower() or "auth" in page.url.lower()
        print(f"Guest redirected to login: {is_login}")

        # Check for KYC data leak markers
        kyc_count = await page.locator("[data-testid='rider-kyc-card']").count()
        kyc_badge_count = await page.locator(".kyc-status-badge").count()
        print(f"KYC cards found: {kyc_count}")
        print(f"KYC badges found: {kyc_badge_count}")

        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
