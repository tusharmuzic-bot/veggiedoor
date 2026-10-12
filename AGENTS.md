<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

<!-- LOVABLE:END -->

## Project architecture

- Storefront header navigation uses a separate row below wide-desktop widths and compact fixed-size action controls so laptop navigation never collides with search.
- Preload the homepage's CMS-resolved poster and primary font weights from its own head, reusing the shared public query; start hero video downloads only after document load and idle time to protect LCP.

- Define the browser favicon only in the root route using a square raster in public; leaf routes must not override it so the same icon appears site-wide.

- Customer avatars use profile records as the source of truth, canonical storage URLs at rest, and shared signed-URL rendering; uploads update the identity query immediately to keep the header and editor synchronized.

- Delivery coordinates remain immutable inside `orders.address_snapshot`; this keeps the exact checkout location with the historical address without duplicating mutable columns.
- Delivery-zone management is available only to admin, super-admin, and delivery-manager roles so the admin UI matches database permissions.
- Public shop data uses per-instance and shared edge caches keyed by build identity and `public_cache_version`; await shared writes and validate versions on every read so cold instances benefit without stale CMS edits or cross-release payloads.
- Homepage responses expose anonymous app preparation time via Server-Timing; this separates application work from live network/hosting delays without caching personalized HTML.
- Pre-render only the public homepage with explicit static path discovery disabled; refresh shared public queries after hydration so the build snapshot never replaces current CMS data or private shopper state.
- During homepage prerender, load public data directly without live cache-version checks, edge writes or visit telemetry; these request-time operations add avoidable network trips to the one-off static render.
- Service-worker navigation caching and offline fallback apply only to the public homepage; purge the legacy all-navigation cache during registration so private pages are never replayed from disk.
