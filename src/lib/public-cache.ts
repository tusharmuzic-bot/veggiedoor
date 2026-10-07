// Version-stamped server cache for public, user-agnostic shop data.
// Database triggers bump `public_cache_version` whenever products, categories
// or homepage content change, so each request does one tiny version lookup and
// reuses the cached data only while the version is unchanged. Admin edits are
// visible to shoppers on the very next request.
import type { SupabaseClient } from "@supabase/supabase-js";

type Entry<T> = { version: number; at: number; value: Promise<T> };
const entries = new Map<string, Entry<unknown>>();
// Safety net in case a version bump is ever missed.
const MAX_AGE_MS = 5 * 60_000;

export type CacheStats = { hits: number; misses: number; lastLoadMs: number | null; lastVersionMs: number | null };
export const cacheStats: Record<string, CacheStats> = {};

function stats(scope: string) {
  return (cacheStats[scope] ??= { hits: 0, misses: 0, lastLoadMs: null, lastVersionMs: null });
}

export async function versionedCache<T>(
  scope: "catalog" | "site",
  client: SupabaseClient,
  load: () => Promise<T>,
): Promise<T> {
  const s = stats(scope);
  const t0 = Date.now();
  // The version table is locked to the server role; read it with the
  // privileged client (server-only module, dynamically imported).
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("public_cache_version")
    .select("version")
    .eq("scope", scope)
    .maybeSingle();
  s.lastVersionMs = Date.now() - t0;
  const version = Number((data as { version?: number } | null)?.version ?? -1);
  const hit = entries.get(scope) as Entry<T> | undefined;
  if (hit && version !== -1 && hit.version === version && Date.now() - hit.at < MAX_AGE_MS) {
    s.hits++;
    return hit.value;
  }
  s.misses++;
  const l0 = Date.now();
  const value = version === -1 ? load() : loadViaEdgeCache(scope, version, load);
  entries.set(scope, { version, at: Date.now(), value });
  value.then(
    () => {
      s.lastLoadMs = Date.now() - l0;
      // Record fresh database load times (cache misses only) for the live dashboard.
      void supabaseAdmin
        .from("perf_samples")
        .insert({ kind: "query", path: scope, duration_ms: s.lastLoadMs })
        .then(() => undefined, () => undefined);
    },
    () => {
      if (entries.get(scope)?.value === value) entries.delete(scope);
    },
  );
  return value;
}
