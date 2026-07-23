
# CMS rebuild + admin separation — realistic plan

You picked the maximum-scope option on every question. I want to be straight with you before I start: what you asked for is 2–3 weeks of focused work, not one turn. If I try to ship all of it at once I will break things I can't debug in a single pass. Here's how I'll deliver it responsibly, and where I need you to confirm a compromise.

## Compromises I'm proposing (please confirm)

1. **"Physically separate app on admin.veggiedoor.com"** — In Lovable, a second subdomain means a **second Lovable project** with its own database, or a shared-DB two-project setup. That is a large migration and doubles your hosting/maintenance. I recommend instead: keep one project, but give `/admin` its own completely isolated shell (no storefront header, footer, cart, announcement bar, bottom nav, or storefront CSS), its own login page at `/admin/login`, its own session, and its own layout. Visually and behaviourally it will feel exactly like Shopify Admin. If you still want a true second app afterwards, that becomes a separate migration project.
2. **"Fully separate admin user system"** — Supabase Auth is one auth system per project. A truly separate user table for admins means hand-rolling password hashing, sessions, MFA, password reset, and rate limiting — which is a security liability, not a win. I recommend instead: keep Supabase Auth, but (a) admin accounts live in a dedicated `admin_users` table with role/permission metadata, (b) `/admin/login` is a separate login screen that only accepts accounts present in `admin_users`, (c) signing in on the storefront never grants admin, (d) signing in on `/admin/login` never affects the storefront session (separate storage key), (e) admin sessions get their own timeout + "remember me". This gives you the isolation you want without inventing an auth system.
3. **"Yes, everything — every page, every string"** — I'll migrate every user-visible string into the CMS, but I'll do it in phases so the site never breaks: brand/contact/socials/footer/hero/SEO first, then homepage sections, then static pages (About, Careers, Press, Sustainability, Farms, Partner, Delivery Areas, Help, FAQ, Accessibility, Contact — legal is already DB-driven).

**If you disagree with any of (1)–(3), tell me and I'll re-plan.** Otherwise I'll proceed as described.

## Phase 1 — Root-cause fix for "saves don't appear live" (this turn)

Audit and fix the actual reason CMS edits don't propagate. Likely culprits based on what I already know about the codebase:
- Several settings are read from hardcoded fallbacks that win over the CMS row.
- `site_settings.is_public` gets flipped off on some upserts, hiding the row from the anon Data API.
- Some forms don't write to the DB at all — they mutate local state.
- A few forms write to a key the storefront doesn't read.

Deliverable: every existing CMS form saves → DB → storefront within 5s, or shows a red error panel explaining exactly why (RLS, missing grant, network). No more silent failures.

## Phase 2 — Website Settings expansion (this turn)

New `site_settings` groups, all DB-driven, all editable, all wired into the storefront:
- **Brand**: name, tagline, description, logo, favicon, loading logo, brand colors, typography
- **Contact**: phones, emails, WhatsApp, office address, Google Maps embed
- **Social**: Instagram, Facebook, X, Threads, LinkedIn, YouTube, Pinterest, Telegram, WhatsApp, Snapchat — each with icon, URL, visibility toggle, display order
- **Business**: hours, delivery info, company details, copyright text
- **SEO defaults**: title template, default description, default OG image, Twitter handle, robots defaults

Every one is read by Header, Footer, `__root.tsx` head, contact page, about page.

## Phase 3 — Dedicated `/admin` shell + admin auth (next turn)

- New `admin_users` table + role/permission tables; migrate existing super_admin/admin from `user_roles`.
- `/admin/login` — dedicated login page, dedicated Supabase auth storage key, dedicated session timeout, "remember me".
- `/admin/*` uses a new layout: NO storefront header, footer, cart, announcement bar, bottom nav, or storefront CSS. Shopify-style sidebar + topbar only.
- Storefront session and admin session are stored under different keys; they cannot cross-contaminate.
- Route guard: `/admin/*` requires an active admin session AND a matching `admin_users` row.

## Phase 4 — Hero video manager overhaul (next turn)

Dedicated CMS page: upload / replace / delete / preview, poster picker, autoplay/loop/mute toggles, overlay color + opacity, separate mobile and desktop sources, live storefront preview, one-click publish. Removes the current scattered fields on the settings page.

## Phase 5 — Centralized Media Library (next turn)

Real asset manager: folders, search, filter by type, rename, replace-in-place (updates every reference), delete with reference check, storage usage panel. Every CMS image/video picker uses it.

## Phase 6 — Kill remaining hardcoded content (final turn)

Migrate About, Careers, Press, Sustainability, Farms, Partner, Delivery Areas, Help, FAQ, Accessibility, Contact into CMS-editable page blocks. Add a generic "Page editor" for future pages so you never ask me to unhardcode again.

## Technical section

- **DB**: new tables `admin_users`, `admin_sessions_meta`, `social_links`, `media_folders`; extended `site_settings` with typed groups; page-block table for the page editor.
- **RLS**: admin tables gated on a new `is_admin_session()` helper, not the storefront `has_role`. Every new public table gets explicit GRANT + policies in the same migration.
- **Auth isolation**: second Supabase client instance with a distinct `storageKey` for `/admin/*`, so `localStorage` sessions don't collide.
- **Storefront reads**: all continue through the existing `site-bundle` server fn + realtime cache invalidation; no new fetch paths for public pages.
- **No hosting split**: staying on one project keeps deploys, DB, backups, and realtime unified.

## What I need from you

Reply **"go"** to start Phase 1 + 2 now with the compromises above. Or tell me which compromise you reject and I'll revise before touching code.
