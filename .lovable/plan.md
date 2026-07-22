This is a large multi-turn upgrade. I'll ship it in ordered phases so each one lands stable and testable. Nothing here breaks existing routes, orders, or checkout — additive schema + progressive UI replacement.

## Phase 1 — Flexible product weight & pricing (foundation)

Extend `products` with pricing/quantity config:

- `pricing_mode`: `variants` | `per_kg` | `per_gram` | `per_unit`
- `price_per_kg`, `price_per_gram`, `price_per_unit` (nullable)
- `min_qty_g`, `max_qty_g`, `default_qty_g`, `step_g`
- `weight_variants` jsonb: `[{grams, price, label?, savings_pct?}]`
- `allow_custom_qty` bool
- `unit_label` (e.g. "bunch", "pc")

Migration includes GRANTs and preserves existing rows (backfill from current `defaultWeight`/price fields). Update `veggie-data.ts` price helpers to honor `pricing_mode`.

## Phase 2 — Interactive quantity selector

New `<QuantitySelector />` used on product detail + card quick-add:

- Slider (Radix) bound to `min/max/step`
- +/- buttons + manual numeric input
- Live: price, savings vs per-kg base, estimated calories/protein/carbs (scaled from nutrition per 100g), ETA line
- Smooth Framer transitions, no reflow jank
- Falls back to variant chips when `pricing_mode = variants`

Wire into `product.$slug.tsx` (replaces current weight buttons) and cart line-items (edit qty inline).

## Phase 3 — Admin product editor overhaul

Rebuild `/admin/products` edit form with tabbed sections: Basics · Media · Pricing & Weights · Inventory · Nutrition · SEO · Flags. Pricing tab exposes all Phase 1 fields with a live preview using the same `<QuantitySelector />`. Media tab adds gallery reorder + video URL list.

## Phase 4 — Cinematic hero + homepage polish

- Hero: looping muted farm video (CMS-editable `hero.video_url` + `poster_url` in `homepage_sections`), glass overlay with headline, search pill, CTAs. `<video>` with `preload="metadata"`, `playsinline`, poster fallback, `prefers-reduced-motion` → static poster.
- Homepage: add Videos strip (featured videos from existing `videos` table), subtle parallax on category cards, section reveal animations already present kept minimal.

## Phase 5 — About page redesign

Rewrite `/about` with sections: Mission, Vision, Farmers, Quality Promise, Farm-to-Door timeline (animated), Tech, Delivery Network, Stats counters, embedded video, gallery. All copy + media pulled from `site_content` keys so admin can edit.

## Phase 6 — Sound settings in CMS

New admin panel `/admin/settings` → "Sound library":

- Enable/disable globally
- Per-event toggle (cart, checkout, success, error, notify, wishlist)
- Volume
- Upload custom sound per event (Supabase `cms-media` bucket, `sfx/` prefix)
- Preview button per event

`sfx.ts` extended to prefer uploaded URL when present (HTMLAudioElement), falling back to synthesized WebAudio recipe. Settings persist per-site in `site_settings` and per-user prefs unchanged.

## Phase 7 — SEO & perf sweep

- Add BreadcrumbList JSON-LD to product/category/blog/recipe/video routes
- Product schema: reflect pricing_mode (Offer with `priceSpecification`)
- Image `loading="lazy"` + `decoding="async"` audit
- Preload LCP hero poster
- Confirm sitemap includes new content types (already does)

## Phase 8 — QA pass

Run typecheck, hit `/`, `/shop`, `/product/:slug`, `/cart`, `/checkout`, `/admin/products`, `/admin/settings` via Playwright. Verify: slider math, cart persistence with custom grams, admin form save→live sync, hero video autoplay + reduced-motion fallback, sound upload → playback.

## Technical notes

- All new DB changes ship in one migration with GRANTs, RLS unchanged (admin-write, public-read where already public).
- Cart schema (`weightGrams`) already supports arbitrary grams — no store migration needed; add a `customQty` flag only if needed for UI.
- New components: `src/components/veggie/QuantitySelector.tsx`, `src/components/veggie/HeroVideo.tsx`, `src/components/admin/ProductEditorTabs.tsx`, `src/components/admin/SoundLibraryPanel.tsx`.
- Rollout order matches phases; each phase is a single agent turn ending in a working build.

## What I need from you

Reply **"go"** to start Phase 1 (schema + pricing helpers). Or tell me to reorder — e.g. "hero first" or "skip About for now" — and I'll adjust.
