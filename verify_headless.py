import asyncio
import os
import json
from pathlib import Path
from playwright.async_api import async_playwright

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
            print("Session injected")
        
        await page.goto("http://localhost:8080/admin/logistics")
        await asyncio.sleep(5)
        
        print("URL:", page.url)
        content = await page.content()
        print("Page content snippet:", content[:1000])
        
        buttons = await page.query_selector_all("button")
        for btn in buttons:
            text = await btn.inner_text()
            if text: print(f"Button found: {text}")
            
        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
