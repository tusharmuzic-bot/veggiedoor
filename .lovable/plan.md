## Phase 2 — CMS-backed homepage, navigation, footer, and legal pages

Everything the homepage, header/footer, and legal routes render will come from the database. Admins edit in `/admin`, the storefront reflects changes on the next fetch (and immediately with the existing realtime invalidation).

---

### New database tables

All tables get `authenticated` full access + `anon` SELECT on active/published rows, plus `updated_at` triggers.

1. **`homepage_sections`** — ordered, toggleable page composition
   - `key` (hero | featured_categories | bestsellers | seasonal | offers | testimonials | faq | cta_banner)
   - `title`, `subtitle`, `display_order`, `is_active`, `config` (jsonb for per-section knobs like "which category ids to feature")

2. **`site_content`** — key/value JSONB for freeform copy blocks
   - Seeds: `hero` (eyebrow, title, subtitle, primary CTA, secondary CTA, background image), `cta_banner`, `promo_strip`, `about_snippet`

3. **`testimonials`** — `name`, `role`, `quote`, `avatar_url`, `rating`, `display_order`, `is_active`

4. **`faqs`** — `question`, `answer` (markdown), `category`, `display_order`, `is_active`

5. **`offers`** — homepage promo cards: `title`, `description`, `image_url`, `cta_label`, `cta_href`, `badge`, `display_order`, `is_active`, optional `starts_at`/`ends_at`

6. **`nav_menus`** — `key` (header | footer_shop | footer_company | footer_support | mobile), `label`
   **`nav_items`** — `menu_id`, `label`, `href` OR `route` + `params` (jsonb), `parent_id` (for mega-menu groups), `display_order`, `is_active`, `open_in_new_tab`, optional `icon`

7. **`legal_pages`** — `slug` (privacy | terms | refund | shipping | cookies | accessibility), `title`, `body` (markdown), `seo_title`, `seo_description`, `updated_at`, `is_published`

Seed all tables with the current hardcoded copy so nothing visually changes on deploy.

---

### Server functions (`src/lib/site-content.functions.ts`)

Public readers (publishable-key client, anon SELECT):
- `getHomepageSections()` — sections + hydrated config
- `getSiteContent(key)` / `getAllSiteContent()`
- `listTestimonials()`, `listFaqs()`, `listOffers()`
- `getNavMenu(key)` — tree with children
- `getLegalPage(slug)`

All batched into a single `getSiteBundle()` for the root loader so one query hydrates the whole shell.

---

### Frontend rewire

- `__root.tsx` loader also primes `siteBundle` cache; realtime subscribes to all new tables → invalidates on change.
- `Header.tsx` + `MegaMenu.tsx` + `MobileBottomNav.tsx` read `nav_menus`.
- `Footer.tsx` reads `nav_menus` (shop/company/support columns) + `site_content.footer_tagline`.
- `routes/index.tsx` renders sections in `homepage_sections` order, each pulling from its table (hero → `site_content.hero`, testimonials → `testimonials`, etc.). Inactive sections skipped.
- `routes/faq.tsx` renders `faqs` grouped by category.
- Legal routes (`privacy`, `terms`, `refund`, `shipping`, `cookies`, `accessibility`) become one dynamic pattern reading `legal_pages` by slug, with SEO from the row. `head()` derives title/description from loader data.

---

### Admin CMS additions (`/admin`)

New pages, all gated by existing RBAC (`admin` or `super_admin`):
- `/admin/homepage` — reorder sections (drag), toggle active, edit hero copy + CTAs + background image (Storage picker), edit CTA banner and promo strip
- `/admin/testimonials` — table + editor with avatar upload
- `/admin/faqs` — table with category grouping + markdown editor
- `/admin/offers` — table + editor with image upload and schedule window
- `/admin/navigation` — tabbed by menu (Header / Footer Shop / Footer Company / Footer Support / Mobile), drag-reorder, add/edit/delete items, internal-route picker or external URL
- `/admin/legal` — list of legal pages, markdown editor with live preview + SEO fields

Sidebar in `admin.tsx` gets links to each.

---

### Verification

- Build + typecheck
- Playwright: load `/`, verify hero/testimonials/FAQ render from DB; toggle a homepage section off in admin → confirm it disappears on refresh
- Toggle a nav item inactive → confirm it drops from header/footer
- Edit `/privacy` markdown → confirm updated content and SEO title render

---

### Out of scope (Phase 3)

Media library UI, CSV bulk import, content revisions/audit diffs, scheduled publishing, draft workflow beyond `is_active`/`is_published`, per-locale content.

Approve and I'll ship the migration first, then the readers, admin pages, and rewired components in follow-up turns.