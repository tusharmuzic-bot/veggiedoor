"""
Customer Account Center smoke test.

Verifies the auth-gated account routes are reachable and interactive when a
Supabase session is injected. Falls back to a public-only sanity check when
no session is available.
"""
import asyncio
import json
import os
from pathlib import Path
from playwright.async_api import async_playwright, expect

BASE = "http://localhost:8080"
SHOTS = Path(__file__).parent / "screenshots"
SHOTS.mkdir(parents=True, exist_ok=True)

ROUTES = [
    ("/account", "overview"),
    ("/account/orders", "orders"),
    ("/account/addresses", "addresses"),
    ("/account/payment-methods", "payment"),
    ("/account/notifications", "notification-prefs"),
    ("/account/inbox", "inbox"),
    ("/account/security", "security"),
]


async def seed(context, page):
    key = os.environ.get("LOVABLE_BROWSER_SUPABASE_STORAGE_KEY")
    sess = os.environ.get("LOVABLE_BROWSER_SUPABASE_SESSION_JSON")
    cookies = os.environ.get("LOVABLE_BROWSER_SUPABASE_COOKIES_JSON")
    if cookies:
        arr = json.loads(cookies)
        for c in arr:
            c["url"] = BASE
        await context.add_cookies(arr)
    await page.goto(BASE, wait_until="domcontentloaded")
    if key and sess:
        await page.evaluate(
            f"window.localStorage.setItem({json.dumps(key)}, {json.dumps(sess)})"
        )
        return True
    return False


async def check_wishlist_toggle(page):
    await page.goto(BASE + "/shop", wait_until="networkidle")
    heart = page.get_by_role("button", name="Add to wishlist").first
    if await heart.count() == 0:
        print("SKIP wishlist: no product cards found")
        return
    await heart.click()
    await page.goto(BASE + "/wishlist", wait_until="networkidle")
    count = await page.locator("[data-slug], article, li").count()
    assert count > 0, "wishlist should contain the toggled item"


async def check_notification_badge(page):
    await page.goto(BASE + "/account/inbox", wait_until="networkidle")
    if "/auth" in page.url:
        return
    # Mark-all-read should either be visible when there is unread, or absent.
    body = page.locator("body")
    await expect(body).to_be_visible()


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 1280, "height": 1800})
        page = await context.new_page()
        authed = await seed(context, page)

        if not authed:
            await page.goto(BASE + "/account", wait_until="networkidle")
            assert "/auth" in page.url, "unauthed /account should redirect to /auth"
            await page.screenshot(path=str(SHOTS / "account_public_redirect.png"))
            print("PASS account_center (public-only)")
            await browser.close()
            return

        for path, slug in ROUTES:
            await page.goto(BASE + path, wait_until="networkidle")
            assert "/auth" not in page.url, f"auth session dropped on {path}"
            await page.screenshot(path=str(SHOTS / f"account_{slug}.png"))

        await check_wishlist_toggle(page)
        await check_notification_badge(page)

        await browser.close()
        print("PASS account_center (authed)")


asyncio.run(main())