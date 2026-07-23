Five focused CMS/admin upgrades. Each builds on existing tables (`homepage_sections`, `page_seo`, `site_settings`, `admin_activity_log`) and the existing realtime + BroadcastChannel sync path.

## 1. Drag-and-drop homepage section reorder

- Install `@dnd-kit/core` + `@dnd-kit/sortable`.
- In `/admin` add a new route `admin.homepage.tsx` (or extend `admin.settings.tsx`) that lists rows from `homepage_sections` ordered by `display_order`.
- Drag reorders update `display_order` in bulk via a single Supabase RPC/upsert; write an `admin_activity_log` entry per reorder.
- Storefront (`src/routes/index.tsx`) already reads `homepage_sections` — enforce `.order("display_order", { ascending: true })` and remove any client-side re-sorting.

## 2. Propagation metrics + >10s alerting

- New client util `src/lib/propagation-metrics.ts`: when admin saves settings/SEO/logo, mark timestamp keyed by row id in a small `propagation_metrics` table (or reuse `admin_activity_log` metadata).
- Storefront `SiteSeoHandler` + `Logo` acknowledge new values on receipt via a lightweight server function that records `time_to_propagate_ms`.
- `/admin/sync-health` gets a new "Propagation" panel: rolling avg, p95, and a red alert badge when any recent update exceeded 10s. Toast + audit-log warning row when threshold breached.

## 3. Server-side JSON-LD validation

- New server function `validateJsonLd` in `src/lib/seo.functions.ts`: parses JSON, verifies root type, `@context`, required fields per `@type` (Article/Product/Organization/FAQPage/BreadcrumbList), returns structured errors/warnings.
- Admin SEO save calls it; save is blocked on errors, warnings shown inline.
- `SiteSeoHandler` gains a defensive guard: if stored `schema_json` fails a lightweight shape check, skip emitting the `<script>` tag and log to console + `admin_activity_log`.

## 4. Draft/preview mode for SEO + JSON-LD

- Migration: add `draft_title`, `draft_description`, `draft_og_*`, `draft_schema_json`, `draft_updated_at`, `draft_updated_by` columns to `page_seo`; same for relevant `site_settings` rows via a `draft` jsonb column.
- Admin SEO editor gets "Save draft" and "Publish" buttons; live preview panel toggles Draft vs Published.
- `SiteSeoHandler` reads draft fields only when URL has `?preview=1` AND user has admin role (via existing `usePreviewMode` + `useAdminRoles`).

## 5. Settings audit log with revert

- `admin_activity_log` already exists and `DiffViewer` already supports rollback for products/categories. Extend `canRollback` + `DiffViewer` handlers to cover `site_settings`, `page_seo`, `homepage_sections`, and logo changes.
- Wire every save in `admin.settings.tsx`, `admin.seo.tsx`, and the new homepage reorder to call `logAdminAction("<entity>.update", entity, id, { before, after })`.
- Activity page filter presets get "Settings", "SEO", "Homepage" quick chips.

## Technical notes

- Realtime: all four tables are already on `supabase_realtime` publication; no schema-side realtime work needed beyond new columns.
- RLS: draft columns inherit existing `page_seo`/`site_settings` policies — only admins can write; anon read remains restricted to published fields via a view or a policy that excludes draft columns from the anon SELECT list.
- Metrics: `propagation_metrics` table gets `authenticated` INSERT (any signed-in tab can ack) and admin-only SELECT.

## Deliverables

- 1 migration (draft columns + propagation_metrics + policies/grants)
- New files: `src/routes/_authenticated/admin.homepage.tsx`, `src/lib/seo.functions.ts`, `src/lib/propagation-metrics.ts`
- Edits: `admin.seo.tsx`, `admin.settings.tsx`, `admin.sync-health.tsx`, `SiteSeoHandler.tsx`, `Logo.tsx`, `DiffViewer.tsx`, `index.tsx`
- 1 new dep: `@dnd-kit/core` + `@dnd-kit/sortable`

Approve and I'll ship it end-to-end.