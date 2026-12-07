import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getPublicCatalog } from "@/lib/catalog.functions";
import { getSiteBundle } from "@/lib/site-content.functions";
import type { PublicCatalog } from "@/lib/catalog.functions";
import type { SiteBundle } from "@/lib/site-content.functions";

const EMPTY_CATALOG: PublicCatalog = { products: [], categories: [] };
const EMPTY_SITE_BUNDLE: SiteBundle = {
  sections: [],
  content: {},
  testimonials: [],
  faqs: [],
  offers: [],
  menus: {},
  legalIndex: [],
  settings: {},
  announcements: [],
};

async function loadBrowserCatalog(): Promise<PublicCatalog> {
  const [productsResult, categoriesResult] = await Promise.all([
    supabase.from("products").select("*").eq("is_active", true).eq("is_draft", false).order("name"),
    supabase.from("categories").select("*").eq("is_active", true).eq("is_draft", false).order("name"),
  ]);
  if (productsResult.error) throw productsResult.error;
  if (categoriesResult.error) throw categoriesResult.error;
  const stagingCategoryIds = new Set(
    (categoriesResult.data ?? [])
      .filter((category) => category.name.trim().toLowerCase() === "staging test produce")
      .map((category) => category.id),
  );
  return {
    products: (productsResult.data ?? []).filter(
      (product) => !stagingCategoryIds.has(product.category_id ?? ""),
    ),
    categories: (categoriesResult.data ?? []).filter(
      (category) => !stagingCategoryIds.has(category.id),
    ),
  };
}

export const catalogQueryOptions = queryOptions({
  queryKey: ["public-catalog"],
  queryFn: async () => {
    try {
      // Read public tables in the browser so the shop does not depend on a
      // server-function request succeeding at runtime.
      const catalog = typeof window !== "undefined"
        ? await loadBrowserCatalog()
        : await getPublicCatalog();
      const stagingCategoryIds = new Set(
        catalog.categories
          .filter((category) => category.name.trim().toLowerCase() === "staging test produce")
          .map((category) => category.id),
      );
      return {
        products: catalog.products.filter(
          (product) => !stagingCategoryIds.has(product.category_id ?? ""),
        ),
        categories: catalog.categories.filter(
          (category) => !stagingCategoryIds.has(category.id),
        ),
      };
    } catch (error) {
      if (import.meta.env.DEV) {
        const code = (error as { code?: string; name?: string } | null)?.code;
        console.warn("[public-catalog] load failed", code ?? "unknown");
      }
      // Public storefront content is optional for first paint; keep routes
      // renderable during a transient catalog-service outage.
      return EMPTY_CATALOG;
    }
  },
  staleTime: 300_000,
  refetchOnMount: "always",
});

export const siteBundleQueryOptions = queryOptions({
  queryKey: ["site-bundle"],
  queryFn: async () => {
    try {
      return await getSiteBundle();
    } catch {
      // Components already have built-in copy/media defaults for an empty CMS bundle.
      return EMPTY_SITE_BUNDLE;
    }
  },
  staleTime: 300_000,
});

// Build-time HTML is a public snapshot, not the source of current prices.
// Force a background read after hydration even when that snapshot is recent.
// fetchQuery deduplicates concurrent readers and preserves the rendered data.
export async function refreshPublicHomepage(client: QueryClient): Promise<void> {
  await Promise.all([
    client.fetchQuery({ ...catalogQueryOptions, staleTime: 0 }),
    client.fetchQuery({ ...siteBundleQueryOptions, staleTime: 0 }),
  ]);
}
