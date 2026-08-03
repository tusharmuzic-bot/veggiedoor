# E2E order flow test

Places a real order through the storefront UI, then verifies within a few
seconds that the order and its line items reach the database — i.e. show
up in the CMS admin panel.

## What it does

1. Signs in as a test customer via `/auth`.
2. Adds the first product on `/shop` to the cart.
3. Walks the multi-step checkout wizard to the confirmation screen.
4. Extracts the signed-in user id from `localStorage`.
5. Polls the Data API (`orders`, `order_items`) for up to 10 s to confirm the
   row and its items are visible.
6. Optionally re-authenticates as an admin to confirm the CMS view can read
   the same order (mirrors the `/admin/orders` panel).

RLS scopes reads to the current user, and the CMS admin panel reads from
the same Data API — so if the polling step sees the row, the CMS sees it
too.

## Prerequisites

Create a test customer once via `/auth` sign-up. Optionally create a second
account and grant it the `admin` role via the CMS.

Set these env vars before running:

| Variable                                 | Required    | Purpose                                                                                                                |
| ---------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------- |
| `E2E_BASE_URL`                           | recommended | Full URL of the site under test (`https://veggiedoor.lovable.app` in production). Defaults to `http://localhost:8080`. |
| `E2E_EMAIL` / `E2E_PASSWORD`             | yes         | Test customer credentials.                                                                                             |
| `VITE_SUPABASE_URL`                      | yes         | Copy from `.env`.                                                                                                      |
| `VITE_SUPABASE_PUBLISHABLE_KEY`          | yes         | Copy from `.env`.                                                                                                      |
| `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` | optional    | If provided, also verifies an admin session can read the row.                                                          |

## Run

```bash
node scripts/e2e/order-flow.mjs
```

Exit code `0` on pass, `1` on failure. Both the browser flow and the DB
verification print a step-by-step trace so a failing run shows exactly
which step regressed.
