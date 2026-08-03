# E2E hero-sync test

Verifies that a CMS `site_settings` change (hero video URL + headline)
propagates to the live storefront within 10 seconds.

## What it does

1. Signs in as an admin via the Data API.
2. Snapshots the current `site_settings` `general` row.
3. Upserts a new `hero_video_url`, enables the hero video, and sets a
   unique `hero_headline` timestamp.
4. Loads the storefront in headless Chromium.
5. Polls the rendered DOM for up to 10 seconds until both the new
   headline text and a `<video>`/`<source>` pointing at the new URL are
   present.
6. Restores the original settings row.

## Env vars

| Variable                                 | Required    | Purpose                                                               |
| ---------------------------------------- | ----------- | --------------------------------------------------------------------- |
| `E2E_BASE_URL`                           | recommended | Storefront URL (defaults to `http://localhost:8080`).                 |
| `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` | yes         | Admin credentials.                                                    |
| `VITE_SUPABASE_URL`                      | yes         | Copy from `.env`.                                                     |
| `VITE_SUPABASE_PUBLISHABLE_KEY`          | yes         | Copy from `.env`.                                                     |
| `E2E_HERO_VIDEO_URL`                     | optional    | Override the URL published (defaults to a synthetic timestamped URL). |

## Run

```bash
node scripts/e2e/hero-sync.mjs
```

Exits `0` on success, non-zero if the storefront fails to reflect the
change within 10 seconds. Failure output includes the last DOM sample so
you can see what the page was rendering.
