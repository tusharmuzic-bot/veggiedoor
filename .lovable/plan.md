## Goal

Make the database the single source of truth. Nothing rendered on the site should come from a hardcoded TS array. Everything the CMS shows must reflect real site content, and every edit in the CMS must appear instantly on the live site.

This is a multi-phase build. I'll ship Phase 1 first, verify, then move to Phase 2.

---

## Current state (why the CMS looks "empty")

- `products` and `categories` tables exist and the admin CRUD works — but they are empty. All 30+ products and 8 categories the site renders come from `src/lib/veggie-data.ts` (hardcoded constants: `CATEGORIES`, `PRODUCTS`, `BESTSELLERS`, `SEASONAL_PICKS`).
- Homepage hero, testimonials, FAQ, footer links, nav menu, legal pages, mega-menu bestsellers — all hardcoded in components.
- Result: admin creates a product → it saves to DB → but the storefront doesn't read the DB, so nothing shows up. That's the disconnect.

---

## Phase 1 — Seed + wire storefront to DB (this turn)

**Database**
- Extend `products` with fields the frontend uses but the table is missing: `tagline`, `origin`, `shelf_life`, `storage`, `cooking_tips` (text[]), `benefits` (text[]), `nutrition` (jsonb), `weights` (int[]), `is_bestseller`, `is_seasonal`, `rating`, `reviews_count`, `gallery` (text[]).
- Extend `categories` with `short_description`, `display_order`, `is_active`.
- Migration seeds all 8 categories and all ~30 products from `veggie-data.ts` into these tables (images stay as `/src/assets/...` URLs — Phase 3 moves them to Storage).

**Frontend rewire — replace hardcoded reads with DB queries**
- `src/lib/veggie-data.ts` → keep types + helpers (`formatINR`, `priceFor`, `scaleNutrition`, `formatWeight`), delete data constants.
- New `src/lib/catalog.functions.ts` with public `createServerFn` readers (publishable-key client, `TO anon` SELECT policies):
  `listCategories`, `listProducts`, `getProductBySlug`, `listBestsellers`, `listSeasonal`, `productsByCategory`, `searchProducts`.
- Routes converted to `ensureQueryData` + `useSuspenseQuery`:
  `/` (index), `/shop`, `/category/$slug`, `/product/$slug`, mega-menu, search modal, cart lookups.
- Realtime: add `products` and `categories` to `supabase_realtime` publication; storefront queries invalidate on change → CMS edits appear live without refresh.

**Admin polish**
- Products table already works; make sure new columns (bestseller, seasonal, tagline, gallery, nutrition JSON) are editable in the existing editor.
- Categories page: add `display_order` drag handle + `is_active` toggle.

**Verify**
- Build + typecheck.
- Playwright: load `/`, `/shop`, `/product/tuscan-kale` — confirm images/prices match pre-migration.
- Toggle a product to inactive in admin → verify it disappears from storefront on next fetch.

---

## Phase 2 — Homepage / nav / footer / legal CMS (next turn)

New tables + editors:
- `site_content` (key/value JSONB) for hero title/subtitle/CTAs, testimonials, promotional strips.
- `homepage_sections` (ordered, toggleable: hero, featured-categories, bestsellers, seasonal, testimonials, faq, cta-banner).
- `nav_menus` + `nav_items` (header + footer, drag-reorderable).
- `faqs` (question, answer, category, order).
- `legal_pages` (privacy, terms, refund, shipping, cookies, accessibility — markdown body + SEO).
- `testimonials` (name, role, quote, avatar, rating).
- Admin sections for each. Frontend components read from DB via public server fns.

## Phase 3 — Media library + bulk tools + inventory + audit

- Central media library UI over existing `cms-media` bucket: folders, rename, replace, reuse across products.
- Product image uploads move from URL fields to Storage picker (Phase 1 keeps existing URLs working).
- CSV import/export for products (bulk create, bulk price/stock/category update).
- Low-stock threshold + notifications; auto-decrement on order placement (trigger).
- `content_revisions` table + audit log UI (already have `admin_activity_log`; extend to record diffs and support restore).
- Draft / scheduled publish for blog + products.

---

## Technical notes

- Public reads use a server-side publishable client + narrow `TO anon` SELECT policies (`is_active = true`). Admin writes stay under `authenticated` + role checks.
- Server functions live in `src/lib/*.functions.ts` (client-safe path). Admin client stays inside handlers only.
- Route loaders on public routes (`/`, `/shop`, `/category/$slug`, `/product/$slug`) call the public fns → SSR-safe, no auth token needed. `head()` derives OG tags from loader data for product pages.
- Realtime subscription in `__root.tsx` invalidates `["catalog", ...]` query keys on `products`/`categories` change.

---

## Out of scope for Phase 1

Homepage hero copy, testimonials, FAQ, nav, footer, legal pages, media library, CSV bulk import, version history — all handled in Phase 2/3.

After Phase 1 lands and you've verified, say "go phase 2" and I'll ship the homepage/nav/footer CMS.