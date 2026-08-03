// Public catalog reader — server-side fetch of active products + categories.
// Uses the publishable server client (no user session), scoped by the
// `Anyone views active products/categories` RLS policies.
import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type DbProduct = Database["public"]["Tables"]["products"]["Row"];
export type DbCategory = Database["public"]["Tables"]["categories"]["Row"];

export type PublicCatalog = {
  products: DbProduct[];
  categories: DbCategory[];
};

function makeClient() {
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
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

export const getPublicCatalog = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicCatalog> => {
    const supabase = makeClient();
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
  },
);
