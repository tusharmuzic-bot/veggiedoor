import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { catalogQueryOptions, siteBundleQueryOptions } from "@/lib/public-shop-queries";
import { hydrateCatalog } from "@/lib/veggie-data";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    // Send only the two public snapshots used by the server HTML. Private
    // account and admin queries must never be included in the page payload.
    dehydrate: () => ({
      catalog: queryClient.getQueryData(catalogQueryOptions.queryKey),
      site: queryClient.getQueryData(siteBundleQueryOptions.queryKey),
    }),
    hydrate: ({ catalog, site }) => {
      if (catalog) {
        queryClient.setQueryData(catalogQueryOptions.queryKey, catalog);
        hydrateCatalog(catalog);
      }
      if (site) queryClient.setQueryData(siteBundleQueryOptions.queryKey, site);
    },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
