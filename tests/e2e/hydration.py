"""
Verifies that cart/wishlist/checkout do NOT flash their empty-state UI
during hydration when persisted state already contains items.

Approach:
  1. Seed `veggiedoor:cart` + `veggiedoor:wishlist` in localStorage on the
     origin, then reload each route.
  2. Poll the DOM aggressively from the moment the document starts loading
     and record whether the empty-state copy ever appears in the first
     ~1.5s of rendering.

Exit code 0 = pass, 1 = fail. Screenshots land in ./screenshots/.
"""
import asyncio
import json
from pathlib import Path
from playwright.async_api import async_playwright

BASE = "http://localhost:8080"
SHOTS = Path(__file__).parent / "screenshots"
SHOTS.mkdir(parents=True, exist_ok=True)

CART_STATE = {
    "state": {"items": [{"slug": "alphonso-mango", "weightGrams": 500, "qty": 2}]},
    "version": 0,
}
WISHLIST_STATE = {"state": {"slugs": ["alphonso-mango", "tuscan-kale"]}, "version": 0}

EMPTY_MARKERS = {
    "/cart": ["Your basket is empty", "basket is empty"],
    "/wishlist": ["Your wishlist is empty", "wishlist is empty"],
    "/checkout": ["Your basket is empty", "basket is empty"],
}

async def seed(page):
    await page.evaluate(
        f"""() => {{
            localStorage.setItem('veggiedoor:cart', {json.dumps(json.dumps(CART_STATE))});
            localStorage.setItem('veggiedoor:wishlist', {json.dumps(json.dumps(WISHLIST_STATE))});
        }}"""
    )

async def check_route(page, path):
    markers = EMPTY_MARKERS[path]
    # Sample the DOM ~every 40ms for 1500ms starting the moment we navigate.
    saw_empty = await page.evaluate(
        """async ({ url, markers }) => {
            const start = performance.now();
            let seen = false;
            const check = () => markers.some(m => document.body && document.body.innerText.includes(m));
            const nav = window.location.href !== url ? fetch(url).catch(() => {}) : Promise.resolve();
            void nav;
            return new Promise((resolve) => {
                const iv = setInterval(() => {
                    if (check()) { seen = true; clearInterval(iv); resolve(true); }
                    if (performance.now() - start > 1500) { clearInterval(iv); resolve(seen); }
                }, 40);
            });
        }""",
        {"url": BASE + path, "markers": markers},
    )
    return saw_empty

async def main():
    failures = []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        ctx = await browser.new_context(viewport={"width": 1280, "height": 1800})
        page = await ctx.new_page()

        # Prime the origin so we can write to localStorage.
        await page.goto(BASE, wait_until="domcontentloaded")
        await seed(page)

        for path in ["/cart", "/wishlist", "/checkout"]:
            await page.goto(BASE + path, wait_until="commit")
            saw_empty = await check_route(page, path)
            await page.wait_for_load_state("networkidle")
            await page.screenshot(path=str(SHOTS / f"hydration_{path.strip('/')}.png"))
            if saw_empty:
                failures.append(f"{path}: empty-state text appeared during hydration")
                print(f"FAIL {path}: flashed empty state")
            else:
                print(f"PASS {path}: no empty flash")

        await browser.close()

    if failures:
        print("\n".join(failures))
        raise SystemExit(1)
    print("hydration: all routes clean")

asyncio.run(main())