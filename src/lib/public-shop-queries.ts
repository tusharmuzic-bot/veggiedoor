import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { getPublicCatalog } from "@/lib/catalog.functions";
import { getSiteBundle } from "@/lib/site-content.functions";

export const catalogQueryOptions = queryOptions({
  queryKey: ["public-catalog"],
  queryFn: () => getPublicCatalog(),
  staleTime: 300_000,
});

export const siteBundleQueryOptions = queryOptions({
  queryKey: ["site-bundle"],
  queryFn: () => getSiteBundle(),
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