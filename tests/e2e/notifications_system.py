import asyncio
import json
import os
from pathlib import Path
from playwright.async_api import async_playwright

SCREENSHOTS = Path(__file__).parent / "screenshots"
SCREENSHOTS.mkdir(parents=True, exist_ok=True)

async def setup_auth(context):
    storage_key = os.environ.get("LOVABLE_BROWSER_SUPABASE_STORAGE_KEY")
    session_json = os.environ.get("LOVABLE_BROWSER_SUPABASE_SESSION_JSON")
    cookies_json = os.environ.get("LOVABLE_BROWSER_SUPABASE_COOKIES_JSON")

    if cookies_json:
        cookies = json.loads(cookies_json)
        for c in cookies:
            c["url"] = "http://localhost:8080"
        await context.add_cookies(cookies)

    page = await context.new_page()
    await page.goto("http://localhost:8080")
    if storage_key and session_json:
        await page.evaluate(
            f"window.localStorage.setItem({json.dumps(storage_key)}, {json.dumps(session_json)})"
        )
    return page

async def main():
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 1280, "height": 1800})
        
        auth_status = os.environ.get("LOVABLE_BROWSER_AUTH_STATUS")
        if auth_status != "injected":
            print(f"Skipping authenticated tests: auth_status is {auth_status}")
            await browser.close()
            return

        page = await setup_auth(context)
        
        # 1. Verify notification bell presence and unread count
        await page.goto("http://localhost:8080/")
        await page.wait_for_selector("button[aria-label*='Notifications']")
        
        # 2. Test "Mark all as read"
        # Open bell
        await page.click("button[aria-label*='Notifications']")
        await page.screenshot(path=str(SCREENSHOTS / "notif_1_opened.png"))
        
        # Check if there are unread items
        unread_badge = await page.query_selector("button[aria-label*='Notifications'] span")
        if unread_badge:
            count_text = await unread_badge.inner_text()
            print(f"Initial unread count: {count_text}")
            
            # Click "Mark all as read"
            # In Notification2, it's a button with text "Mark all as read"
            await page.get_by_text("Mark all as read").click()
            await page.wait_for_timeout(1000) # Wait for persist
            
            # Verify badge is gone or 0
            unread_badge_after = await page.query_selector("button[aria-label*='Notifications'] span")
            if not unread_badge_after:
                print("Badge successfully cleared after 'Mark all as read'")
            else:
                print("Badge still present after 'Mark all as read'")
                
            # Full page reload verification
            await page.reload()
            await page.wait_for_timeout(2000)
            unread_badge_reload = await page.query_selector("button[aria-label*='Notifications'] span")
            if not unread_badge_reload:
                print("Badge remains cleared after full page reload")
            else:
                print("FAILURE: Badge reappeared after reload")
        else:
            print("No initial unread notifications to test 'Mark all as read'")

        # 3. Test Realtime updates (Simulation/Observation)
        # Note: True E2E realtime requires triggering a DB insert.
        # We can at least check if the bell subscription is active in console logs if we had them.

        # 4. Role Separation Check (Admin vs Customer)
        await page.goto("http://localhost:8080/account/notifications")
        await page.wait_for_selector("h1:has-text('Notifications')")
        
        # Check that Admin-only categories (Media, Variant, etc) are NOT present
        admin_cats = ["Media variant jobs", "Scheduled CSV imports"]
        for cat in admin_cats:
            if await page.get_by_text(cat).is_visible():
                print(f"FAILURE: Admin category '{cat}' visible to customer!")
            else:
                print(f"Category '{cat}' correctly hidden from customer.")

        await page.screenshot(path=str(SCREENSHOTS / "customer_notif_prefs.png"))

        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
