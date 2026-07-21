## Scope

Four connected admin/CMS upgrades:

### 1. Import history + validation
- New table `import_runs` (mode, file_name, total/ok/error counts, results jsonb, source_csv text, actor_id).
- Pre-import CSV validator with per-column, per-row error messages (required fields, numeric/boolean parsing, unknown `category_slug`, duplicate slug in file, URL sanity for image_url).
- "Download error report" button → CSV of failed rows with an added `_error` column.
- Import history panel on `/admin/import`: recent runs with row totals, success/fail counts, timestamp, actor.
  - "Re-run failed rows" → loads only the failed rows back into the parser.
  - "Download failed rows" → same CSV as above from history.
- Every completed run writes a row into `import_runs` and an entry into `admin_activity_log`.

### 2. Admin audit log everywhere
- Client helper `logAdminAction(action, entity, entity_id?, metadata?)` writing to `admin_activity_log` with the current route path in metadata.
- Instrument existing CMS mutation sites: products (create/update/delete/publish), categories, blog, recipes, coupons, offers, homepage_sections, faqs, testimonials, nav menus/items, legal pages, SEO, roles, media (upload/replace/delete/tag).
- Extend the existing Activity Log page to show actor email, route, and expandable metadata JSON, with a filter by entity + text search.

### 3. Confirm-before-publish
- Reusable `<ConfirmDialog>` for destructive/publish actions.
- Publish buttons for products, blog, recipes now open a confirmation showing entity name + a summary ("This will make it live on the storefront"). Unpublish stays one-click.
- Same dialog reused for bulk publish from list views.

### 4. Image replace with presets + responsive variants
- Media picker/detail gains a "Replace with preset" flow: presets `hero (1920x1080)`, `product (1200x1200)`, `thumb (600x600)`, `og (1200x630)`.
- Client-side crop UI (canvas-based, no new heavy deps) with aspect lock per preset; user drags to reposition.
- On save: generates 3 responsive variants (1x, 2x, and a small placeholder) via canvas, uploads under `cms-media/<folder>/<id>/<preset>-<w>.jpg`, updates `media_files` with a new `variants` jsonb column: `{ preset, srcset: [{ w, url }], sizes }`.
- Product/homepage image renderers use the largest variant as `src` and emit `srcset`/`sizes` when present.

## Migrations

- `import_runs` table + GRANT + RLS (admins only) + updated_at trigger.
- `media_files.variants jsonb not null default '[]'` + `preset text`.
- `admin_activity_log`: add `route text` column (nullable).

## Files touched

- New: `src/lib/admin-audit.ts`, `src/components/admin/ConfirmDialog.tsx`, `src/components/admin/ImageEditor.tsx`, `src/lib/image-variants.ts`, `src/lib/csv-validation.ts`, `src/components/admin/ImportHistory.tsx`.
- Edited: `admin.import.tsx`, `admin.activity.tsx`, `admin.products.tsx`, `admin.blog.tsx`, `admin.recipes.tsx`, `admin.media.tsx`, `MediaPicker.tsx`, `ProductCard.tsx` (srcset), `index.tsx` hero image renderer.

## Out of scope

- Server-side image processing (kept fully client-side to avoid new infra).
- Excel (.xlsx) parsing — CSV only; users export from Excel as today.
