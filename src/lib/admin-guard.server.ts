/**
 * Server-side admin authorization for admin-only server functions.
 * Reads the httpOnly `vd_admin_at` admin-session cookie (the same cookie the
 * /admin gate uses) and verifies the holder has admin/super_admin.
 */
import { getRequestHeader } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";

function parseCookie(header: string | null | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return rest.join("=");
  }
  return null;
}

export async function assertAdminRequest(): Promise<string> {
  const token = parseCookie(getRequestHeader("cookie") ?? null, "vd_admin_at");
  if (!token || token.split(".").length !== 3) throw new Error("Admin sign-in required");
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  const isOpaque = key.startsWith("sb_publishable_") || key.startsWith("sb_secret_");
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        h.set("Authorization", `Bearer ${token}`);
        if (isOpaque && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data?.user) throw new Error("Admin session expired");
  const uid = data.user.id;
  const [adm, sup] = await Promise.all([
    client.rpc("has_role", { _user_id: uid, _role: "admin" }),
    client.rpc("has_role", { _user_id: uid, _role: "super_admin" }),
  ]);
  if (!adm.data && !sup.data) throw new Error("Admin access required");
  return uid;
}
