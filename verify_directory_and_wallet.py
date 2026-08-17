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
        
        # Inject admin session
        storage_key = os.environ.get("LOVABLE_BROWSER_SUPABASE_STORAGE_KEY")
        session_json = os.environ.get("LOVABLE_BROWSER_SUPABASE_SESSION_JSON")
        
        page = await context.new_page()
        await page.goto("http://localhost:8080")
        
        if storage_key and session_json:
            await page.evaluate(f"window.localStorage.setItem({json.dumps(storage_key)}, {json.dumps(session_json)})")
        
        # 1. Check Rider Directory in Admin
        await page.goto("http://localhost:8080/admin/logistics")
        await page.wait_for_selector("text=Rider Directory")
        await page.click("text=Rider Directory")
        await asyncio.sleep(2)
        await page.screenshot(path=str(SCREENSHOTS / "admin_rider_directory.png"))
        print("Admin Rider Directory loaded")
        
        # Check for signup date, onboarding stage, and photo
        rows = await page.query_selector_all("tr")
        print(f"Found {len(rows)} rows in directory table")
        
        # 2. Check Rider Earnings (Admin)
        await page.click("text=Rider Earnings")
        await asyncio.sleep(2)
        await page.screenshot(path=str(SCREENSHOTS / "admin_rider_earnings.png"))
        print("Admin Rider Earnings loaded")
        
        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
