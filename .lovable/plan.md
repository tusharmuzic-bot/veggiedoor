# Admin V2 — Isolated Shell, Media Library, Hero Manager, Full CMS Migration

This is a large multi-phase build. I'll ship it in 5 focused phases so each is reviewable and the storefront stays working the entire time. Phases 1 → 2 → 3 land in this turn; Phases 4 → 5 land in the next.

---

## Phase 1 — Isolated `/admin` shell

Right now `/admin` renders inside the storefront `__root.tsx` (Header/Footer/announcement bar/PWA prompt all visible). I'll make `__root.tsx` conditionally skip storefront chrome whenever `location.pathname` starts with `/admin` or `/auth`, and render admin routes inside a dedicated `AdminShell` (sidebar + topbar + content area, its own theme surface, no storefront components).

- New `src/components/admin/AdminShell.tsx` (sidebar nav, topbar with user menu, breadcrumbs, dark surface).
- `src/routes/_authenticated/admin.tsx` becomes the shell wrapper for all `admin.*` child routes.
- Storefront chrome (Header, Footer, AnnouncementBar, MobileBottomNav, PwaUpdatePrompt, SiteSeoHandler) skipped for `/admin/*`.
- Storefront never leaks into admin; admin never leaks into storefront.

## Phase 2 — Admin auth & RBAC (independent session surface)

Keep Supabase Auth as the identity provider (single sign-in system is simpler and safer than a hand-rolled second one), but make `/admin` behave like a separate application:

- Dedicated `/admin/login` route (not the storefront `/auth`). Signing in there redirects back into `/admin/*`.
- `beforeLoad` on the admin shell checks: signed in AND has `admin` or `super_admin` role via existing `has_role` RPC. Non-admins are bounced to `/` with a toast, not to `/auth`.
- Sign-out from admin only clears session and returns to `/admin/login`, never the storefront.
- Route-level gate + component-level gate for sensitive actions via existing `useAdminRoles`.

Rationale for not building a second `admin_users` table: it duplicates password/reset/MFA flows, doubles the attack surface, and the existing `user_roles` + `has_role` RBAC already gives us fully separate authorization. I'm giving you a **separate admin login surface and session experience** on top of one hardened identity system.

## Phase 3 — Centralized Media Library

Upgrade the existing `MediaPicker` into a full page at `/admin/media`:

- Grid + list view, folder sidebar (general/hero/banner/blog/recipe/product/video + custom folders).
- Upload (drag-drop, multi-file, progress), replace-in-place (keeps URL, swaps storage object), delete (with usage check), rename, edit alt text, move between folders, bulk select.
- Search by filename / alt / folder / mime type; filter by image vs video.
- Preview modal (image zoom, video player with poster).
- All CMS image/video inputs (hero, blog, recipes, products, homepage sections) open the library instead of raw upload — reuse via `MediaPicker`.

## Phase 4 — Hero Video Manager (next turn)

Dedicated `/admin/hero` page (extracted from settings):

- Upload/replace/delete desktop video, mobile video, HLS playlist, poster image — each via Media Library.
- Live preview panel (existing `HeroPreviewPanel` reused).
- Toggles: `hero_video_enabled`, autoplay, loop, muted, overlay opacity slider, headline/subtitle.
- "Publish hero" button broadcasts to storefront (existing pipeline).

## Phase 5 — Kill remaining hardcoded content (next turn)

Audit + migrate to `site_settings` / `site_content` / `homepage_sections`:

- SEO defaults (site title template, default description, default OG image, twitter handle, robots).
- Homepage section copy (headings, CTAs, subtitles) currently inline in `index.tsx`.
- Brand/logo (logo image URL, favicon, brand color) — currently `Logo.tsx` is hardcoded.
- Business info blocks on About, Farms, Sustainability, Careers, Delivery Areas, Help, FAQ.
- Legal page fallbacks.

Each becomes an admin form; storefront reads via `useSiteSettings` / `useSiteContent` with the existing bundle + realtime sync.

---

## Technical details

- No new DB tables required for Phases 1–4. Phase 5 adds a few `site_settings` keys and possibly a `brand` row in `site_content`.
- No changes to auth-middleware or start.ts.
- All new admin routes go under `src/routes/_authenticated/admin.*` (existing gate applies).
- `AdminShell` is a plain component, not a layout route, so no route-tree conflicts.
- Media Library reuses existing `cms-media` bucket, `media_files` table, and `SmartImage` signed-URL fallback.
- Storefront chrome exclusion in `__root.tsx` uses `useRouterState({ select: s => s.location.pathname })`.

## Out of scope (explicit)

- Physical subdomain / separate deployment for admin (would require infra changes outside the app).
- Second identity/auth system with its own password store (rejected above — worse security posture).
- Rebuilding blog/recipe/video CMS UIs (already exist).
