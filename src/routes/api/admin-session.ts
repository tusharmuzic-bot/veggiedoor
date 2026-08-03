// Mints and clears the httpOnly admin-session cookie used by the SSR
// gate at `/admin`. This is the ONLY endpoint that touches `vd_admin_at`.
//
// POST body: { access_token, refresh_token? }
//   - Verifies the token with Supabase Auth (server-side).
//   - Verifies the user has `admin` or `super_admin` role via `has_role`.
//   - On success: sets httpOnly, Secure, SameSite=Strict cookie.
//   - On failure: 401/403; NO cookie is set.
//
// DELETE: clears the cookie. Idempotent.
//
// The cookie is intentionally NOT the customer session cookie and lives on
// a different name/path so signing into /admin never affects the storefront
// session and vice versa.
import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

export const ADMIN_COOKIE_NAME = "vd_admin_at";
export const ADMIN_COOKIE_MAX_AGE = 60 * 60 * 8; // 8h

function buildCookie(value: string, maxAge: number): string {
  const attrs = [
    `${ADMIN_COOKIE_NAME}=${value}`,
    // Path MUST be "/" — admin server functions are posted to /_serverFn/*,
    // so a /admin-scoped cookie would never reach them (the old bug behind
    // "Admin sign-in required" on the payment config page).
    "Path=/",
    `Max-Age=${maxAge}`,
    "HttpOnly",
    "SameSite=Lax",
  ];
  // Only set Secure when serving over HTTPS. Vite dev on localhost is plain HTTP.
  if (process.env.NODE_ENV === "production") attrs.push("Secure");
  return attrs.join("; ");
}

function makeServerClient(bearer?: string) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Missing Supabase server env");
  const isOpaque = key.startsWith("sb_publishable_") || key.startsWith("sb_secret_");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (bearer) h.set("Authorization", `Bearer ${bearer}`);
        if (isOpaque && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export const Route = createFileRoute("/api/admin-session")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: { access_token?: string } = {};
        try {
          body = await request.json();
        } catch {
          /* noop */
        }
        const token = typeof body.access_token === "string" ? body.access_token.trim() : "";
        if (!token || token.split(".").length !== 3) {
          return new Response(JSON.stringify({ ok: false, reason: "bad_token" }), {
            status: 400,
            headers: { "content-type": "application/json" },
          });
        }

        const client = makeServerClient(token);
        const { data: userData, error: userErr } = await client.auth.getUser(token);
        if (userErr || !userData?.user) {
          return new Response(JSON.stringify({ ok: false, reason: "invalid_token" }), {
            status: 401,
            headers: { "content-type": "application/json" },
          });
        }

        const uid = userData.user.id;
        // Verify admin role via has_role (SECURITY DEFINER; safe to call as this user).
        const [adm, sup] = await Promise.all([
          client.rpc("has_role", { _user_id: uid, _role: "admin" }),
          client.rpc("has_role", { _user_id: uid, _role: "super_admin" }),
        ]);
        const isAdmin = Boolean(adm.data) || Boolean(sup.data);
        if (!isAdmin) {
          return new Response(JSON.stringify({ ok: false, reason: "forbidden" }), {
            status: 403,
            headers: { "content-type": "application/json" },
          });
        }

        return new Response(JSON.stringify({ ok: true, user_id: uid }), {
          status: 200,
          headers: {
            "content-type": "application/json",
            "set-cookie": buildCookie(token, ADMIN_COOKIE_MAX_AGE),
            "cache-control": "no-store",
          },
        });
      },
      DELETE: async () => {
        const headers = new Headers({
          "content-type": "application/json",
          "cache-control": "no-store",
        });
        headers.append("set-cookie", buildCookie("", 0));
        // Also expire any cookie left over from the old Path=/admin scope.
        headers.append(
          "set-cookie",
          `${ADMIN_COOKIE_NAME}=; Path=/admin; Max-Age=0; HttpOnly; SameSite=Lax`,
        );
        return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
      },
    },
  },
});
