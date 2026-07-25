"""
End-to-end coverage for the notification inbox retry flow.

We inject realistic network errors into the Supabase RPC and REST endpoints
used by mark-read and delete, verify the UI surfaces a retry banner, then
lift the failure and confirm the retry action succeeds.
"""
import asyncio
import json
import os
from pathlib import Path
from playwright.async_api import async_playwright

BASE = "http://localhost:8080"
SHOTS = Path(__file__).parent / "screenshots"
SHOTS.mkdir(parents=True, exist_ok=True)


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


async def mark_read_retry(context):
    page = await context.new_page()
    await page.goto(BASE + "/account/inbox", wait_until="networkidle")
    if "/auth" in page.url:
        print("SKIP mark-read retry: not authed")
        await page.close(); return

    mark = page.get_by_role("button", name="Mark read").first
    if await mark.count() == 0:
        print("SKIP mark-read retry: no unread items")
        await page.close(); return

    fail_active = {"v": True}

    async def route_handler(route):
        url = route.request.url
        if fail_active["v"] and ("mark_delivery_status" in url or "mark_delivery_unread" in url):
            await route.fulfill(status=503, content_type="application/json",
                                body='{"message":"simulated upstream error","code":"503"}')
        else:
            await route.continue_()

    await context.route("**/rest/v1/rpc/**", route_handler)

    await mark.click()
    # A retry banner appears offering to retry the failed action.
    banner = page.locator("[data-testid='retry-queue'] [data-testid='retry-item']")
    await banner.first.wait_for(state="visible", timeout=5000)
    await page.screenshot(path=str(SHOTS / "inbox_retry_banner.png"))

    # Lift the network failure and click Retry — the banner should clear.
    fail_active["v"] = False
    await page.locator("[data-testid='retry-btn']").first.click()
    for _ in range(20):
        await page.wait_for_timeout(200)
        if await banner.count() == 0:
            break
    assert await banner.count() == 0, "retry banner did not clear after successful retry"
    await page.screenshot(path=str(SHOTS / "inbox_retry_cleared.png"))
    print("OK mark-read retry")
    await context.unroute("**/rest/v1/rpc/**")
    await page.close()


async def bulk_delete_retry(context):
    page = await context.new_page()
    await page.goto(BASE + "/account/inbox", wait_until="networkidle")
    if "/auth" in page.url:
        await page.close(); return

    select = page.locator("button[aria-label='Select notification']").first
    if await select.count() == 0:
        print("SKIP delete retry: no items")
        await page.close(); return
    await select.click()

    fail_active = {"v": True}

    async def route_handler(route):
        req = route.request
        if fail_active["v"] and req.method == "DELETE" and "notification_deliveries" in req.url:
            await route.abort("failed")
        else:
            await route.continue_()

    await context.route("**/rest/v1/notification_deliveries*", route_handler)
    page.on("dialog", lambda d: asyncio.create_task(d.accept()))
    await page.locator("[data-testid='bulk-delete']").click()

    banner = page.locator("[data-testid='retry-item'][data-retry-kind='delete']")
    await banner.first.wait_for(state="visible", timeout=5000)

    fail_active["v"] = False
    await banner.locator("[data-testid='retry-btn']").click()
    for _ in range(20):
        await page.wait_for_timeout(200)
        if await banner.count() == 0:
            break
    assert await banner.count() == 0, "delete retry banner did not clear"
    print("OK delete retry")
    await context.unroute("**/rest/v1/notification_deliveries*")
    await page.close()


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 1280, "height": 1800})
        page = await context.new_page()
        authed = await seed(context, page)
        await page.close()
        if not authed:
            probe = await context.new_page()
            await probe.goto(BASE + "/account/inbox", wait_until="networkidle")
            assert "/auth" in probe.url
            print("PASS inbox_retry (public-only)")
            await browser.close(); return
        await mark_read_retry(context)
        await bulk_delete_retry(context)
        await browser.close()
        print("PASS inbox_retry (authed)")


asyncio.run(main())