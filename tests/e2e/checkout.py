"""
Walks the multi-step checkout flow end-to-end and asserts an order is
persisted to `veggiedoor:orders` in localStorage.

Seeds a cart, fills address, keeps the default instant delivery mode,
picks Razorpay, reviews, and places the order. Confirmation view should
expose a tracking id and localStorage must contain the placed order.
"""
import asyncio
import json
from pathlib import Path
from playwright.async_api import async_playwright, expect

BASE = "http://localhost:8080"
SHOTS = Path(__file__).parent / "screenshots"
SHOTS.mkdir(parents=True, exist_ok=True)

CART_STATE = {
    "state": {"items": [{"slug": "alphonso-mango", "weightGrams": 500, "qty": 2}]},
    "version": 0,
}

ADDRESS = {
    "Full name": "Priya Sharma",
    "Phone": "9876543210",
    "PIN code": "560001",
    "Address line": "42 Church Street",
    "City": "Bengaluru",
}

async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        ctx = await browser.new_context(viewport={"width": 1280, "height": 1800})
        page = await ctx.new_page()

        await page.goto(BASE, wait_until="domcontentloaded")
        await page.evaluate(
            f"localStorage.setItem('veggiedoor:cart', {json.dumps(json.dumps(CART_STATE))})"
        )
        await page.goto(BASE + "/checkout", wait_until="networkidle")
        await page.screenshot(path=str(SHOTS / "checkout_1_address.png"))

        # Step 0 — address
        for label, value in ADDRESS.items():
            field = page.get_by_text(label, exact=True).locator("..").locator("input")
            await field.fill(value)

        async def click(name):
            await page.get_by_role("button", name=name).first.click()

        await click("Continue")
        await page.screenshot(path=str(SHOTS / "checkout_2_delivery.png"))

        # Step 1 — delivery (instant is default, no interaction needed)
        await click("Continue")
        await page.screenshot(path=str(SHOTS / "checkout_3_payment.png"))

        # Step 2 — payment. Razorpay is preselected in the store; if not,
        # click any Razorpay-labeled option.
        try:
            await page.get_by_text("Razorpay", exact=False).first.click(timeout=500)
        except Exception:
            pass
        await click("Continue")
        await page.screenshot(path=str(SHOTS / "checkout_4_review.png"))

        # Step 3 — review + place order
        await page.get_by_role("button", name=lambda n: n and n.startswith("Place order")).click()
        # Confirmation animation resolves after the simulated Razorpay handshake.
        await page.wait_for_timeout(1500)
        await page.screenshot(path=str(SHOTS / "checkout_5_confirmation.png"))

        orders_raw = await page.evaluate("localStorage.getItem('veggiedoor:orders')")
        assert orders_raw, "no orders written to localStorage"
        orders = json.loads(orders_raw)["state"]["orders"]
        assert orders, "orders list empty"
        assert orders[0]["status"] == "confirmed", f"unexpected status {orders[0]['status']}"
        print(f"PASS checkout: placed order {orders[0]['id']}")

        await browser.close()

asyncio.run(main())