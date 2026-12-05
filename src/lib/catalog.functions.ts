// Public catalog reader — server-side fetch of active products + categories.
// Uses the publishable server client (no user session), scoped by the
// `Anyone views active products/categories` RLS policies.
import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type DbProduct = Database["public"]["Tables"]["products"]["Row"];
export type DbCategory = Database["public"]["Tables"]["categories"]["Row"];

export type PublicCatalog = {
  products: DbProduct[];
  categories: DbCategory[];
};

function makeClient() { // Runtime bindings fall back to Vite build variables during prerender.
  const url = process.env.SUPABASE_URL || import.meta.env.VITE_SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY!;
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        // New-format sb_publishable_ keys aren't JWTs; strip default bearer.
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

// Public, user-agnostic data cached server-side; invalidated instantly by
// database triggers whenever products or categories change.
export const getPublicCatalog = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicCatalog> => {
    const { versionedCache } = await import("./public-cache");
    const supabase = makeClient();
    return versionedCache("catalog", supabase as never, () => loadPublicCatalog(supabase));
  },
);

// Admin-only performance probe: times fresh (uncached) public queries and
// reports the server cache hit rate. Returns timings only, no shop data.
export const measurePublicQueries = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    } as never);
    const { data: isSuper } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "super_admin",
    } as never);
    if (!isAdmin && !isSuper) throw new Error("Forbidden");
    const sb = makeClient();
    const tables = [
      "products", "categories", "homepage_sections", "site_content", "testimonials",
      "faqs", "offers", "nav_items", "site_settings", "announcement_bar",
    ] as const;
    const timings = await Promise.all(
      tables.map(async (t) => {
        const t0 = Date.now();
        const { count, error } = await sb.from(t).select("*", { count: "exact" }).limit(500);
        return { table: t, ms: Date.now() - t0, rows: count ?? 0, error: error?.message ?? null };
      }),
    );
    const { cacheStats } = await import("./public-cache");
    return { timings, cache: JSON.parse(JSON.stringify(cacheStats)) as Record<string, { hits: number; misses: number; lastLoadMs: number | null; lastVersionMs: number | null }> };
  });

async function loadPublicCatalog(supabase: ReturnType<typeof makeClient>): Promise<PublicCatalog> {
    const [productsRes, categoriesRes] = await Promise.all([
      supabase
        .from("products")
        .select("*")
        .eq("is_active", true)
        .eq("is_draft", false)
        .order("name"),
      supabase
        .from("categories")
        .select("*")
        .eq("is_active", true)
        .eq("is_draft", false)
        .order("name"),
    ]);
    if (productsRes.error) throw productsRes.error;
    if (categoriesRes.error) throw categoriesRes.error;
    return {
      products: productsRes.data ?? [],
      categories: categoriesRes.data ?? [],
    };
}
