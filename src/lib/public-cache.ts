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
  // During prerender there are no visitors or edits to reconcile: capture one
  // fresh public snapshot directly. Version checks, edge persistence and live
  // query telemetry only add network trips to this one-off build render.
  if (typeof process !== "undefined" && process.env.TSS_PRERENDERING === "true") {
    return load();
  }
  const s = stats(scope);
  const t0 = Date.now();
  let version = -1;
  let recordLoadSample: ((durationMs: number) => void) | undefined;
  try {
    // The version table is locked to the server role; read it with the
    // privileged client (server-only module, dynamically imported).
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("public_cache_version")
      .select("version")
      .eq("scope", scope)
      .maybeSingle();
    const rawVersion = error ? undefined : (data as { version?: number } | null)?.version;
    if (typeof rawVersion === "number" && Number.isSafeInteger(rawVersion) && rawVersion >= 0) {
      version = rawVersion;
    }
    if (!error) {
      recordLoadSample = (durationMs) => {
        void Promise.resolve()
          .then(() =>
            supabaseAdmin
              .from("perf_samples")
              .insert({ kind: "query", path: scope, duration_ms: durationMs }),
          )
          .catch(() => undefined);
      };
    }
  } catch {
    // A transient version-check failure must not take down the storefront.
    // Skip cached data and load fresh public content instead.
  }
  s.lastVersionMs = Date.now() - t0;
  const hit = entries.get(scope) as Entry<T> | undefined;
  if (hit && version !== -1 && hit.version === version && Date.now() - hit.at < MAX_AGE_MS) {
    s.hits++;
    return hit.value;
  }
  s.misses++;
  const l0 = Date.now();
  const measuredLoad = async () => {
    const result = await load();
    s.lastLoadMs = Date.now() - l0;
    // Only actual database loads count as query samples, not edge cache hits.
    recordLoadSample?.(s.lastLoadMs);
    return result;
  };
  const value = version === -1 ? measuredLoad() : loadViaEdgeCache(scope, version, measuredLoad);
  entries.set(scope, { version, at: Date.now(), value });
  value.then(
    () => undefined,
    () => {
      if (entries.get(scope)?.value === value) entries.delete(scope);
    },
  );
  return value;
}

// Shared edge cache (Cloudflare Cache API) so every server instance in a data
// centre reuses one copy per data version, instead of each cold instance
// re-running all store queries. Keyed by version, so edits still show instantly.
type EdgeCache = { match(k: string): Promise<Response | undefined>; put(k: string, r: Response): Promise<void> };
function edgeCache(): EdgeCache | null {
  const c = (globalThis as { caches?: { default?: EdgeCache } }).caches;
  return c?.default ?? null;
}

async function loadViaEdgeCache<T>(scope: string, version: number, load: () => Promise<T>): Promise<T> {
  const cache = edgeCache();
  // Include the build identity: a new release may change the bundle shape
  // without changing a database row. Never reuse another release's payload.
  const release = typeof __BUILD_TIMESTAMP__ === "string" ? __BUILD_TIMESTAMP__ : "development";
  const key = `https://public-cache.veggiedoor.internal/${encodeURIComponent(release)}/${scope}/v${version}`;
  if (cache) {
    try {
      const res = await cache.match(key);
      if (res) return (await res.json()) as T;
    } catch {
      /* fall through to a fresh load */
    }
  }
  const value = await load();
  if (cache) {
    // Await persistence before returning. Workers may stop background promises
    // once the response finishes, leaving the next cold instance with no cache.
    try {
      await cache.put(key, new Response(JSON.stringify(value), {
        headers: { "content-type": "application/json", "cache-control": "public, max-age=300" },
      }));
    } catch {
      // A cache outage must not prevent shoppers from receiving fresh data.
    }
  }
  return value;
}
