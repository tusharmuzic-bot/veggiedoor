## Goal

Turn the CMS into a full content control plane: reusable media, live publishing, bulk catalog editing, admin preview, and per-page SEO — all reflected on the storefront without manual refresh.

Ship in three phases. Verify Phase 3 before moving to 4/5.

---

## Phase 3 — Media Library + Realtime + Draft/Publish

**Media Library UI** (over existing `cms-media` bucket)
- New `/admin/media` page: grid view, folders (virtual via path prefix), search, upload (drag-drop + multi-file), rename, delete, replace.
- `media_files` table already exists — extend with `folder`, `alt_text`, `width`, `height`, `mime_type`, `size_bytes`, `used_in` (jsonb array of references, maintained by triggers/hooks).
- Media picker component (`<MediaPicker />`) reused everywhere an image URL is currently a text field:
  - Products (image, gallery)
  - Categories (image)
  - Blog posts (featured image)
  - Recipes (image)
  - Homepage hero/sections (via site_content)
  - Testimonials (avatar)
- Replace hardcoded `/src/assets/*` product images: migrate seeded URLs to media library entries so admins can swap without code.

**Realtime cache invalidation**
- Enable realtime on: `products`, `categories`, `homepage_sections`, `site_content`, `testimonials`, `faqs`, `offers`, `nav_menus`, `nav_items`, `legal_pages`, `page_seo`, `media_files`.
- Root subscriber (`src/lib/realtime-cache.ts`) listens on all above, invalidates matching TanStack Query keys (`["public-catalog"]`, `["site-bundle"]`, `["legal", slug]`, etc.). Auto-tears down on unmount.

**Draft / Publish workflow**
- Add `status` (`draft` | `published`) + `published_at` to: `products`, `categories`, `blog_posts`, `recipes`, `homepage_sections`, `site_content`, `testimonials`, `faqs`, `offers`, `legal_pages`.
- Update public `TO anon` SELECT policies: `WHERE status = 'published'`.
- Owner/admin SELECT policies for drafts (already scoped via `has_role`).
- Public server fns filter by published status; admin fns return all.
- Admin editors add "Save draft" / "Publish" / "Unpublish" buttons.
- Existing rows migrated to `status = 'published'` so nothing disappears.

---

## Phase 4 — Bulk Import / Export + Live Preview

**Bulk CSV / Excel**
- New `/admin/bulk` page with tabs: Products, Categories, Pricing, Stock, Images.
- **Export**: server fn generates CSV/XLSX from current data (all columns, incl. image URLs).
- **Import**: upload CSV/XLSX → parse client-side with `papaparse` (CSV) / `xlsx` (Excel) → server fn validates row-by-row (Zod) → dry-run preview showing create/update/skip/error counts per row → confirm → apply as a transaction.
- Templates downloadable so admins get correct headers.
- Image column: accepts URL or media library filename (looks up `media_files`).
- Progress bar via streaming server route (`/api/admin/bulk-import`) for large files.
- Success/error log downloadable as CSV.

**Live Preview mode**
- Preview route `/admin/preview/*` renders any storefront page against a "draft snapshot" of `site_content`, `homepage_sections`, `nav_menus` — including unpublished changes.
- Editor pages get a "Preview" side-panel iframe (`?preview=1` query flag → server fns return draft data for authenticated admins).
- Query context: `getSiteBundle({ includeDrafts: true })` when caller is admin + preview flag set.
- Toolbar overlay in preview mode with "Publish all pending", "Discard drafts", device toggle (mobile / tablet / desktop).

---

## Phase 5 — Per-Page SEO from CMS

- `page_seo` table already exists — extend usage:
  - Admin `/admin/seo` gets per-route editor with fields: title, description, og:title, og:description, og:image (via MediaPicker), canonical override, robots (index/noindex), JSON-LD blob.
  - New public server fn `getPageSeo(path)`.
  - Every top-level route's `head()` merges DB-provided SEO over its defaults (leaf routes win via TanStack meta dedupe).
  - Dynamic routes (`/product/$slug`, `/category/$slug`, `/blog/$slug`) pull SEO from the row itself + fallback to `page_seo` pattern (e.g., `/product/*`).
  - Sitemap regenerated from `page_seo` + published catalog rows.

---

## Technical notes

- All new tables/columns via migrations with GRANT + RLS in the same migration.
- Media library uploads use existing `cms-media` bucket (private) + signed URLs for admin, public URLs for published content moved to `product-images` (or public bucket policy).
- Bulk import runs under `requireSupabaseAuth` + `has_role('admin')`; batches of 500 rows per DB round-trip.
- Realtime channel is a single subscription with a table→queryKey map to keep connection count low.
- Draft preview uses admin bearer + `?preview=1` query fed into loader; SSR still safe because loader awaits the authenticated server fn.

---

## Out of scope

- Scheduled publish (post-Phase 5).
- Version history / revert (Phase 6).
- Multi-language / localization.
- Approval workflow (editor → reviewer → publish).

---

Reply "go phase 3" to start. I'll ship Phase 3 in one pass, verify, then move to 4 and 5.