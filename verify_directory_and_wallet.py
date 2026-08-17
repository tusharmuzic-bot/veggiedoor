import asyncio
import os
import json
from pathlib import Path
from playwright.async_api import async_playwright

SCREENSHOTS = Path("/tmp/browser/rider_verify")
SCREENSHOTS.mkdir(parents=True, exist_ok=True)

async def main():
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 1280, "height": 1800})
        
        storage_key = os.environ.get("LOVABLE_BROWSER_SUPABASE_STORAGE_KEY")
        session_json = os.environ.get("LOVABLE_BROWSER_SUPABASE_SESSION_JSON")
        
        page = await context.new_page()
        await page.goto("http://localhost:8080")
        
        if storage_key and session_json:
            await page.evaluate(f"window.localStorage.setItem({json.dumps(storage_key)}, {json.dumps(session_json)})")
        
        # 1. Check Rider Directory in Admin
        await page.goto("http://localhost:8080/admin/logistics")
        
        # Wait for any tab to be visible then find directory
        await page.wait_for_selector("button:has-text('Live Tracking')", timeout=10000)
        await page.click("button:has-text('Rider Directory')")
        await asyncio.sleep(2)
        await page.screenshot(path=str(SCREENSHOTS / "admin_rider_directory.png"))
        
        # Check table contents
        headers = await page.inner_text("table thead")
        print(f"Table Headers: {headers}")
        
        # 2. Check Rider Earnings (Admin) - Wallet System
        await page.click("button:has-text('Rider Earnings')")
        await asyncio.sleep(2)
        await page.screenshot(path=str(SCREENSHOTS / "admin_rider_earnings_wallet.png"))
        
        # Check for wallet/withdrawal sections
        earnings_text = await page.inner_text("main")
        print(f"Earnings Page Text Check: {'Pending Withdrawal Requests' in earnings_text}")
        print(f"Wallet Balance Check: {'Rider Wallets' in earnings_text}")
        
        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
