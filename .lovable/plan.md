## Scope

Four hardening tasks. Server-side gate uses cookie-bridged admin session + SSR loader; server-fn RBAC becomes a full audit (there are almost no admin-only server functions today — admin writes go through the browser `adminSupabase` client against RLS-gated tables, so hardening = RLS audit + wrap privileged writes in `requireAdmin` server fns).

## 1. Cookie-bridged admin session + SSR `/admin` loader

- On admin sign-in success in `AdminLoginScreen`, POST the admin access token to a new server route `src/routes/api/admin-session.ts` that:
  - Verifies the token with `supabase.auth.getUser(token)`.
  - Verifies role via `has_role(user_id, 'admin' | 'super_admin')`.
  - Sets httpOnly, Secure, SameSite=Strict cookie `vd_admin_at` (short TTL, refreshed on activity) and `vd_admin_uid`.
  - Returns 403 if not admin.
- On admin sign-out, DELETE clears the cookie.
- Convert `src/routes/admin.tsx` from `ssr: false` to a `beforeLoad` that:
  - Reads `vd_admin_at` cookie via `getRequestHeader('cookie')` in a server fn `verifyAdminCookie`.
  - Re-validates the token + role server-side.
  - Non-admins → return a flag; component renders Access Denied. Unauthenticated → renders AdminLoginScreen (no redirect, keeps URL at `/admin`).
- Client `AdminGate` continues to also verify (belt-and-suspenders), but SSR shell no longer leaks admin HTML pre-auth.

## 2. Server-fn RBAC hardening

- Add `requireAdmin` middleware in `src/integrations/supabase/auth-middleware.ts` — extends `requireSupabaseAuth`, calls `has_role(userId, 'admin')` OR `'super_admin'`, throws 403 otherwise.
- Add `requireSuperAdmin` variant.
- Audit every `*.functions.ts`: none currently perform admin writes (all admin writes go through client `adminSupabase` + RLS). Confirmed via grep. Action: document this + add a smoke test that any *future* server fn touching admin-only tables must use `requireAdmin`.
- RLS audit script `db/tests/admin_rls_audit.sql`: for each admin-mutable table (products, categories, blog_posts, recipes, homepage_sections, coupons, nav_menus, site_settings, redirects, etc.) assert INSERT/UPDATE/DELETE policies gate on `has_role(auth.uid(), 'admin')`. Runs in `db-regression.yml`.

## 3. Storefront-chrome guard (dual)

- **Static lint**: `scripts/check-admin-imports.mjs` — walks `src/routes/admin*.tsx` + `src/components/admin/**`, fails if it imports `@/components/veggie/(Header|Footer|MobileBottomNav|AnnouncementBar|ProfileMenu|CartSheet|GooeySearch|SearchModal|PageShell)`. Wired into `package.json` `lint` and CI.
- **Runtime Playwright**: `tests/e2e/admin_isolation.spec.ts` (Playwright, not Python — matches existing `.spec.ts` pattern). Visits `/admin`, `/admin/products`, `/admin/orders` unauthenticated + as customer + as admin. Asserts absence of `[data-storefront-chrome]` (add this attr to `Header`, `Footer`, `MobileBottomNav`) and presence of `[data-admin-shell]`.

## 4. Cross-session E2E

- `tests/e2e/session_isolation.spec.ts` (Playwright). Uses env `E2E_CUSTOMER_EMAIL/PASS`, `E2E_ADMIN_EMAIL/PASS`; skips if unset.
- Flow: sign in as customer at `/auth`, verify `/account` loads. Open `/admin`, sign in as admin. Verify `localStorage[sb-veggiedoor-auth]` (customer key) and `localStorage[sb-veggiedoor-admin-auth]` are distinct users. Reload `/admin` → still admin; reload `/account` → still customer. Open new tab (new BrowserContext linked via storageState) → same assertion holds. Sign out of admin → customer session on `/account` still valid. Sign out of customer → admin session on `/admin` still valid.

## Files to add/change

**New**
- `src/routes/api/admin-session.ts` — cookie mint/clear route.
- `src/lib/admin-session.functions.ts` — `verifyAdminCookie` server fn used by `admin.tsx` loader.
- `scripts/check-admin-imports.mjs` — static import guard.
- `tests/e2e/admin_isolation.spec.ts`, `tests/e2e/session_isolation.spec.ts`.
- `db/tests/admin_rls_audit.sql`.

**Edit**
- `src/integrations/supabase/auth-middleware.ts` — add `requireAdmin`, `requireSuperAdmin`.
- `src/routes/admin.tsx` — swap `ssr: false` for cookie loader, wire POST/DELETE to session route on sign-in/out.
- `src/components/veggie/Header.tsx`, `Footer.tsx`, `MobileBottomNav.tsx` — add `data-storefront-chrome` attr on root.
- `src/routes/__root.tsx` — add `data-admin-shell` marker when on `/admin`.
- `package.json` — `"lint:admin-isolation": "node scripts/check-admin-imports.mjs"`, add to CI.
- `.github/workflows/security-checks.yml` — invoke lint + Playwright specs.

## Explicit non-goals

- Not moving admin auth off Supabase Auth.
- Not adding a separate admin subdomain (would be a cleaner isolation but larger change).
- Not rewriting admin CMS pages to go through server fns (they still hit `adminSupabase` → RLS); the RLS audit + admin cookie is the security boundary.

## Verification

- `bun run lint:admin-isolation` — passes.
- `bun run tsgo` — clean.
- `psql -f db/tests/admin_rls_audit.sql` — all admin tables gated.
- Playwright: `admin_isolation.spec.ts`, `session_isolation.spec.ts` — green when env creds set.
- Manual: curl `/admin` unauthenticated → HTML contains AdminLoginScreen, no Header/Footer markers.

Approve to proceed, or tell me which sections to trim (e.g. drop RLS audit script, or skip cookie bridge and keep client-only gate).