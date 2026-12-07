// @vitest-environment node
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

const db = vi.hoisted(() => ({
  version: 1,
  error: null as unknown,
  lookupFailure: null as unknown,
  clientFailure: null as unknown,
  insert: vi.fn(),
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      if (db.clientFailure) throw db.clientFailure;
      if (table === "perf_samples") {
        return {
          insert: (row: unknown) => {
            db.insert(row);
            return Promise.resolve({ error: null });
          },
        };
      }
      return {
        select: () => ({ eq: () => ({ maybeSingle: async () => {
          if (db.lookupFailure) throw db.lookupFailure;
          return { data: { version: db.version }, error: db.error };
        } }) }),
      };
    },
  },
}));

const client = {} as SupabaseClient;
let stored: Map<string, Response>;
let put: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.resetModules();
  db.version = 1;
  db.error = null;
  db.lookupFailure = null;
  db.clientFailure = null;
  db.insert.mockClear();
  stored = new Map();
  put = vi.fn(async (key: string, response: Response) => { stored.set(key, response.clone()); });
  vi.stubGlobal("caches", { default: {
    match: vi.fn(async (key: string) => stored.get(key)?.clone()), put,
  } });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("public server cache", () => {
  it("builds a fresh static snapshot without live cache or telemetry work", async () => {
    vi.stubEnv("TSS_PRERENDERING", "true");
    db.error = new Error("version lookup must not affect the build");
    const { versionedCache, cacheStats } = await import("./public-cache");
    const load = vi.fn(async () => ({ title: "Fresh build snapshot" }));
    expect(await versionedCache("site", client, load))
      .toEqual({ title: "Fresh build snapshot" });
    expect(load).toHaveBeenCalledTimes(1);
    expect(put).not.toHaveBeenCalled();
    expect(db.insert).not.toHaveBeenCalled();
    expect(cacheStats).toEqual({});
  });

  it("serves a cold instance from the shared cache without querying the catalog", async () => {
    const first = await import("./public-cache");
    const load = vi.fn(async () => ({ price: 90 }));
    expect(await first.versionedCache("catalog", client, load)).toEqual({ price: 90 });
    vi.resetModules();
    const cold = await import("./public-cache");
    expect(await cold.versionedCache("catalog", client, load)).toEqual({ price: 90 });
    expect(load).toHaveBeenCalledTimes(1);
    expect(db.insert).toHaveBeenCalledTimes(1);
  });

  it("reads an admin edit on the next request instead of reusing an older version", async () => {
    const { versionedCache } = await import("./public-cache");
    await versionedCache("catalog", client, async () => ({ price: 90 }));
    db.version = 2;
    expect(await versionedCache("catalog", client, async () => ({ price: 120 }))).toEqual({ price: 120 });
    expect(stored.size).toBe(2);
  });

  it("waits for shared persistence before completing a cold load", async () => {
    let finish: (() => void) | undefined;
    put.mockImplementation(() => new Promise<void>((resolve) => { finish = resolve; }));
    const { versionedCache } = await import("./public-cache");
    let completed = false;
    const pending = versionedCache("catalog", client, async () => ["fresh"])
      .then((value) => { completed = true; return value; });
    await vi.waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    expect(completed).toBe(false);
    finish?.();
    expect(await pending).toEqual(["fresh"]);
  });

  it("bypasses cached data when the version lookup fails", async () => {
    const { versionedCache } = await import("./public-cache");
    await versionedCache("catalog", client, async () => ["old"]);
    db.error = new Error("unavailable");
    expect(await versionedCache("catalog", client, async () => ["fresh"])).toEqual(["fresh"]);
    expect(put).toHaveBeenCalledTimes(1);
  });

  it("loads fresh content when the version lookup throws a network error", async () => {
    const { versionedCache } = await import("./public-cache");
    await versionedCache("catalog", client, async () => ["old"]);
    db.lookupFailure = new TypeError("fetch failed");
    const freshLoad = vi.fn(async () => ["fresh"]);

    expect(await versionedCache("catalog", client, freshLoad)).toEqual(["fresh"]);
    expect(freshLoad).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledTimes(1);
  });

  it("returns fresh data even if shared caching is unavailable", async () => {
    put.mockRejectedValue(new Error("cache unavailable"));
    const { versionedCache } = await import("./public-cache");
    expect(await versionedCache("site", client, async () => ({ title: "VeggieDoor" })))
      .toEqual({ title: "VeggieDoor" });
  });

  it("loads public data when the privileged Supabase binding is missing", async () => {
    db.clientFailure = new Error("Missing server credential");
    const { versionedCache } = await import("./public-cache");
    const load = vi.fn(async () => ["public catalog item"]);
    await expect(versionedCache("catalog", client, load)).resolves.toEqual(["public catalog item"]);
    expect(load).toHaveBeenCalledOnce();
    expect(db.insert).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });
});
