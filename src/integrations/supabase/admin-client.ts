// Dedicated Supabase client for the Admin CMS.
//
// This client uses its own localStorage key so the admin session is fully
// isolated from the customer-facing session managed by
// `@/integrations/supabase/client`. That means:
//   - Signing into /admin never signs you into the customer storefront.
//   - Signing out of /admin never clears your customer session.
//   - Both sessions can coexist in the same browser at the same time.
//
// Admin-panel pages that need RLS-scoped DB access should import
// `adminSupabase` from this module instead of the shared client.
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY;

export const ADMIN_STORAGE_KEY = "sb-veggiedoor-admin-auth";

function isNewSupabaseApiKey(value: string): boolean {
  return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}

function makeFetch(key: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );
    if (init?.headers) new Headers(init.headers).forEach((v, k) => headers.set(k, v));
    if (isNewSupabaseApiKey(key) && headers.get("Authorization") === `Bearer ${key}`) {
      headers.delete("Authorization");
    }
    headers.set("apikey", key);
    return fetch(input, { ...init, headers });
  };
}

function make() {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    throw new Error("Missing Supabase env for admin client");
  }
  return createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    global: { fetch: makeFetch(SUPABASE_PUBLISHABLE_KEY) },
    auth: {
      storage: typeof window !== "undefined" ? localStorage : undefined,
      persistSession: true,
      autoRefreshToken: true,
      storageKey: ADMIN_STORAGE_KEY,
    },
  });
}

let _admin: ReturnType<typeof make> | undefined;

export const adminSupabase = new Proxy({} as ReturnType<typeof make>, {
  get(_, prop, receiver) {
    if (!_admin) _admin = make();
    return Reflect.get(_admin, prop, receiver);
  },
});