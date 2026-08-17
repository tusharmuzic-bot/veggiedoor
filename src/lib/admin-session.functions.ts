// Server fn used by the `/admin` beforeLoad to authorize the request
// BEFORE any admin data or component tree is sent to the browser.
//
// Flow:
//   1. Read the httpOnly `vd_admin_at` cookie from the request headers.
//   2. Verify the token with Supabase Auth.
//   3. Verify the user holds `admin` or `super_admin` via has_role().
//   4. Return { phase: 'ok' | 'login' | 'denied', userId? }.
//
// The client `AdminGate` in src/routes/admin.tsx still performs the same
// checks on the client for defence in depth, but this server-side gate is
// the authoritative one: unauthenticated visitors NEVER receive the admin
// component tree in the initial HTML.
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";

export type AdminGatePhase = "ok" | "login" | "denied";
export type AdminGateResult = { phase: AdminGatePhase; userId: string | null };

function parseCookie(header: string | null | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return rest.join("=");
  }
  return null;
}

function makeServerClient(bearer?: string) {
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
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

export const verifyAdminCookie = createServerFn({ method: "GET" }).handler(
  async (): Promise<AdminGateResult> => {
    const cookieHeader = getRequestHeader("cookie") ?? null;
    const token = parseCookie(cookieHeader, "vd_admin_at");
    
    if (!token || token.split(".").length !== 3) {
      return { phase: "login", userId: null };
    }

    try {
      const client = makeServerClient(token);
      
      // 1. Verify token is still valid with Supabase Auth
      const { data: userData, error: userErr } = await client.auth.getUser(token);
      if (userErr || !userData?.user) {
        return { phase: "login", userId: null };
      }

      const uid = userData.user.id;

      // 2. Perform server-side role check via RPC (which is SECURITY DEFINER)
      // This is the source of truth for admin access.
      const { data: isAdmin, error: roleErr } = await client.rpc("has_role", { 
        _user_id: uid, 
        _role: "admin" as const 
      });

      if (roleErr) {
        console.error("Admin verification error:", roleErr);
        return { phase: "denied", userId: uid };
      }

      // 3. Return 'ok' if the user has 'admin' OR 'super_admin' (handled by rpc)
      return { 
        phase: isAdmin ? "ok" : "denied", 
        userId: uid 
      };
    } catch (e) {
      console.error("Admin gate exception:", e);
      return { phase: "login", userId: null };
    }
  },
);
