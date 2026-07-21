// Global realtime cache invalidation.
// One channel, subscribes to all CMS tables, and invalidates matching
// TanStack Query keys so any admin edit hits the storefront live.
import type { QueryClient } from "@tanstack/react-query";
import type { Router } from "@tanstack/react-router";

// Table → list of query keys (prefix match) to invalidate on any change.
const TABLE_INVALIDATIONS: Record<string, string[][]> = {
  products: [["public-catalog"], ["admin-products"], ["catalog"]],
  categories: [["public-catalog"], ["admin-categories"], ["admin-categories-min"], ["catalog"]],
  homepage_sections: [["site-bundle"]],
  site_content: [["site-bundle"]],
  testimonials: [["site-bundle"]],
  faqs: [["site-bundle"]],
  offers: [["site-bundle"]],
  nav_menus: [["site-bundle"]],
  nav_items: [["site-bundle"]],
  legal_pages: [["site-bundle"], ["legal"]],
  media_files: [["admin-media"], ["media-picker"]],
  page_seo: [["page-seo"]],
  blog_posts: [["blog"], ["admin-blog"]],
  recipes: [["recipes"], ["admin-recipes"]],
  site_settings: [["site-settings"]],
  redirects: [["redirects"]],
};

export function subscribeRealtimeCache(
  queryClient: QueryClient,
  router: Router<Record<string, unknown>, string>,
) {
  let cleanup: (() => void) | null = null;
  let disposed = false;

  import("@/integrations/supabase/client").then(({ supabase }) => {
    if (disposed) return;
    const channel = supabase.channel("cms-cache-sync");
    for (const table of Object.keys(TABLE_INVALIDATIONS)) {
      channel.on(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        "postgres_changes" as any,
        { event: "*", schema: "public", table },
        () => {
          for (const key of TABLE_INVALIDATIONS[table] ?? []) {
            queryClient.invalidateQueries({ queryKey: key });
          }
          // Router loaders (public-catalog, site-bundle, legal pages) also
          // read via ensureQueryData — re-run them so SSR-hydrated routes
          // reflect the change without a manual refresh.
          router.invalidate();
        },
      );
    }
    channel.subscribe();
    cleanup = () => {
      supabase.removeChannel(channel);
    };
  });

  return () => {
    disposed = true;
    cleanup?.();
  };
}