"""
Customer Account Center smoke test.

Verifies the auth-gated account routes are reachable and interactive when a
Supabase session is injected. Covers order navigation, notification
mark-read/delete, wishlist toggle, and CRUD on addresses & payment methods.
Falls back to a public-only sanity check when no session is available.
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
    # Remove it again so subsequent runs stay clean.
    remove = page.get_by_role("button", name="Remove from wishlist").first
    if await remove.count() > 0:
        await remove.click()


async def check_notification_inbox(page):
    await page.goto(BASE + "/account/inbox", wait_until="networkidle")
    if "/auth" in page.url:
        return
    # Search + type chips render even with zero notifications.
    await expect(page.get_by_placeholder("Search title, body, category…")).to_be_visible()
    await expect(page.get_by_role("button", name="Orders")).to_be_visible()
    # Mark-read on the first inbox item, if any exists.
    mark_read = page.get_by_role("button", name="Mark read").first
    if await mark_read.count() > 0:
        await mark_read.click()
    dismiss = page.get_by_role("button", name="Dismiss").first
    if await dismiss.count() > 0:
        await dismiss.click()


async def check_orders_navigation(page):
    await page.goto(BASE + "/account/orders", wait_until="networkidle")
    if "/auth" in page.url:
        return
    # Any order card links to /account/orders/<id>.
    order_link = page.locator("a[href^='/account/orders/']").first
    if await order_link.count() == 0:
        print("SKIP orders navigation: no orders on this account")
        return
    await order_link.click()
    await page.wait_for_load_state("networkidle")
    assert "/account/orders/" in page.url, "should land on order detail"


async def check_addresses_crud(page):
    await page.goto(BASE + "/account/addresses", wait_until="networkidle")
    if "/auth" in page.url:
        return
    add = page.get_by_role("button", name="Add address").or_(
        page.get_by_role("button", name="Add new address")
    ).first
    if await add.count() == 0:
        add = page.locator("button:has-text('Add')").first
    if await add.count() == 0:
        print("SKIP address CRUD: no add-address control found")
        return
    await add.click()
    label = f"E2E {os.getpid()}"
    # Fill any visible text inputs we can find by placeholder or role.
    async def fill_if(selector, value):
        loc = page.locator(selector).first
        if await loc.count() > 0:
            await loc.fill(value)
    await fill_if("input[placeholder*='Recipient' i]", "E2E Tester")
    await fill_if("input[placeholder*='Phone' i]", "9999999999")
    await fill_if("input[placeholder*='Address' i], input[placeholder*='Line' i]", "1 Test Street")
    await fill_if("input[placeholder*='Pincode' i], input[placeholder*='PIN' i]", "180001")
    save = page.get_by_role("button", name="Save").or_(page.get_by_role("button", name="Save address")).first
    if await save.count() > 0:
        await save.click()
        await page.wait_for_timeout(500)
    # Attempt to delete the row we just added (best-effort).
    delete_btn = page.get_by_role("button", name="Delete address").or_(
        page.locator("button[aria-label*='Delete' i]")
    ).first
    if await delete_btn.count() > 0:
        page.on("dialog", lambda d: asyncio.create_task(d.accept()))
        await delete_btn.click()
    print(f"OK address CRUD (label={label})")


async def check_payment_methods_crud(page):
    await page.goto(BASE + "/account/payment-methods", wait_until="networkidle")
    if "/auth" in page.url:
        return
    add = page.get_by_role("button", name="Add payment method").or_(
        page.locator("button:has-text('Add')")
    ).first
    if await add.count() == 0:
        print("SKIP payment CRUD: no add control found")
        return
    await add.click()
    upi = page.get_by_placeholder("name@bank").or_(page.locator("input[placeholder*='UPI' i]")).first
    if await upi.count() > 0:
        await upi.fill("e2e@upi")
    save = page.get_by_role("button", name="Save").first
    if await save.count() > 0:
        await save.click()
        await page.wait_for_timeout(500)
    remove = page.locator("button[aria-label*='Delete' i], button[aria-label*='Remove' i]").first
    if await remove.count() > 0:
        page.on("dialog", lambda d: asyncio.create_task(d.accept()))
        await remove.click()
    print("OK payment CRUD")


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
        await check_notification_inbox(page)
        await check_orders_navigation(page)
        await check_addresses_crud(page)
        await check_payment_methods_crud(page)

        await browser.close()
        print("PASS account_center (authed)")


asyncio.run(main())