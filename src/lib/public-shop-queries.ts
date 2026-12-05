import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getPublicCatalog } from "@/lib/catalog.functions";
import { getSiteBundle } from "@/lib/site-content.functions";
import type { PublicCatalog } from "@/lib/catalog.functions";
import type { SiteBundle } from "@/lib/site-content.functions";

const EMPTY_CATALOG: PublicCatalog = { products: [], categories: [] };
const EMPTY_SITE_BUNDLE: SiteBundle = {
  sections: [], content: {}, testimonials: [], faqs: [], offers: [], menus: {},
  legalIndex: [], settings: {}, announcements: [],
};

async function loadBrowserCatalog(): Promise<PublicCatalog> {
  const [productsResult, categoriesResult] = await Promise.all([
    supabase.from("products").select("*").eq("is_active", true).order("name"),
    supabase.from("categories").select("*").eq("is_active", true).order("name"),
  ]);
  if (productsResult.error) throw productsResult.error;
  if (categoriesResult.error) throw categoriesResult.error;
  const catalog = {
    products: productsResult.data ?? [],
    categories: categoriesResult.data ?? [],
  };
  console.info("[public-catalog] browser read", { products: catalog.products.length, categories: catalog.categories.length });
  return catalog;
}

export const catalogQueryOptions = queryOptions({
  queryKey: ["public-catalog"],
  queryFn: async () => {
    try {
      return typeof window !== "undefined" ? await loadBrowserCatalog() : await getPublicCatalog();
    } catch (error) {
      console.error("[public-catalog] load failed", error);
      return EMPTY_CATALOG;
    }
  },
  staleTime: 300_000,
  refetchOnMount: "always",
});

export const siteBundleQueryOptions = queryOptions({
  queryKey: ["site-bundle"],
  queryFn: async () => {
    try { return await getSiteBundle(); }
    catch { return EMPTY_SITE_BUNDLE; }
  },
  staleTime: 300_000,
});

export async function refreshPublicHomepage(client: QueryClient): Promise<void> {
  await Promise.all([
    client.fetchQuery({ ...catalogQueryOptions, staleTime: 0 }),
    client.fetchQuery({ ...siteBundleQueryOptions, staleTime: 0 }),
  ]);
}
