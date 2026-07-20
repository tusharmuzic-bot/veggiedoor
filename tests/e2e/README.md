# VeggieDoor E2E tests

End-to-end smoke tests driven with Playwright (Python). They run against the
local dev server on `http://localhost:8080`.

## Run

```
# 1. Start the dev server in another terminal:
bun run dev

# 2. Run all tests:
python3 tests/e2e/run_all.py
```

Each script exits non-zero on failure and writes screenshots under
`tests/e2e/screenshots/`.

## What's covered

- **`hydration.py`** — seeds cart + wishlist in `localStorage`, refreshes the
  cart, wishlist, and checkout routes, and asserts the persisted UI is
  visible before the first paint stabilizes (no "empty basket" flash).
- **`checkout.py`** — seeds a cart, walks through the address → delivery →
  payment → review → confirmation flow, and asserts an order id lands in
  `veggiedoor:orders` in `localStorage`.
