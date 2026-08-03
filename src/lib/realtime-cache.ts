// Global realtime cache invalidation.
// Two mechanisms keep the storefront synced with the CMS:
//   1. Supabase postgres_changes on every CMS table → invalidates the
//      matching TanStack Query keys and re-runs router loaders.
//   2. A BroadcastChannel ("veggiedoor:cms") — admin mutations post to it
//      as a belt-and-braces fallback so other tabs (and the same tab if
//      realtime is momentarily disconnected) refetch immediately.
// Also keeps the Realtime socket authenticated with the current session
// so postgres_changes on admin-only tables stream through RLS.
import type { QueryClient } from "@tanstack/react-query";
import { syncHealth } from "@/lib/sync-health";

type RouterLike = { invalidate: () => void };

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
  site_settings: [["site-settings"], ["site-bundle"]],
  redirects: [["redirects"]],
  announcement_bar: [["announcement-bar"], ["site-bundle"]],
  coupons: [["coupons"], ["admin-coupons"]],
  videos: [["videos"], ["admin-videos"]],
  orders: [["admin-orders"], ["admin-dashboard-stats"], ["admin-customers"], ["my-orders"]],
  order_items: [["admin-orders"], ["admin-dashboard-stats"]],
};

const BROADCAST_CHANNEL = "veggiedoor:cms";
export type CmsBroadcast = { table: string; op?: "insert" | "update" | "delete" };

/**
 * Fire-and-forget notification from admin mutation handlers so the rest of
 * the app (and other tabs) invalidate immediately, without waiting for the
 * postgres_changes round-trip.
 */
export function broadcastCmsChange(payload: CmsBroadcast): void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return;
  try {
    const bc = new BroadcastChannel(BROADCAST_CHANNEL);
    bc.postMessage(payload);
    bc.close();
    syncHealth.markWrite();
  } catch {
    /* ignore */
  }
}

function invalidateForTable(queryClient: QueryClient, router: RouterLike, table: string): void {
  const keys = TABLE_INVALIDATIONS[table];
  if (keys) {
    for (const key of keys) queryClient.invalidateQueries({ queryKey: key });
  }
  // Router loaders (public-catalog, site-bundle, legal pages) also read
  // via ensureQueryData — re-run them so SSR-hydrated routes reflect the
  // change without a manual refresh.
  router.invalidate();
  syncHealth.recordInvalidation(table);
}

export function subscribeRealtimeCache(queryClient: QueryClient, router: RouterLike) {
  const cleanups: Array<() => void> = [];
  let disposed = false;

  import("@/integrations/supabase/client").then(({ supabase }) => {
    if (disposed) return;

    // Keep the realtime socket authed with the current session so
    // postgres_changes respects RLS for admin-only tables.
    const syncAuth = async () => {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (token) {
        try {
          supabase.realtime.setAuth(token);
        } catch {
          /* noop */
        }
      }
    };
    void syncAuth();
    const { data: authSub } = supabase.auth.onAuthStateChange(() => {
      void syncAuth();
    });

    const channel = supabase.channel("cms-cache-sync");
    for (const table of Object.keys(TABLE_INVALIDATIONS)) {
      channel.on(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        "postgres_changes" as any,
        { event: "*", schema: "public", table },
        () => invalidateForTable(queryClient, router, table),
      );
    }
    syncHealth.setStatus("connecting");
    channel.subscribe((status, err) => {
      if (status === "SUBSCRIBED") syncHealth.setStatus("subscribed");
      else if (status === "CLOSED") syncHealth.setStatus("closed");
      else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        syncHealth.setStatus("errored");
        syncHealth.recordError(`Realtime ${status}`, err?.message);
      }
    });
    cleanups.push(() => {
      authSub.subscription.unsubscribe();
      supabase.removeChannel(channel);
    });
  });

  // BroadcastChannel fallback — cross-tab, and instantaneous for the tab
  // that wrote the change (no wait for the realtime hop).
  if (typeof window !== "undefined" && typeof BroadcastChannel !== "undefined") {
    try {
      const bc = new BroadcastChannel(BROADCAST_CHANNEL);
      bc.onmessage = (ev) => {
        const msg = ev.data as CmsBroadcast | undefined;
        if (!msg?.table) return;
        syncHealth.recordBroadcast(msg.table);
        invalidateForTable(queryClient, router, msg.table);
      };
      cleanups.push(() => bc.close());
    } catch {
      /* ignore */
    }
  }

  // Refetch when the tab is refocused so visitors always see the latest.
  if (typeof window !== "undefined") {
    const onFocus = () => {
      syncHealth.recordFocusRefetch();
      queryClient.invalidateQueries({ queryKey: ["public-catalog"] });
      queryClient.invalidateQueries({ queryKey: ["site-bundle"] });
      queryClient.invalidateQueries({ queryKey: ["site-settings"] });
      router.invalidate();
    };
    window.addEventListener("focus", onFocus);
    cleanups.push(() => window.removeEventListener("focus", onFocus));
  }

  return () => {
    disposed = true;
    for (const fn of cleanups) fn();
  };
}
