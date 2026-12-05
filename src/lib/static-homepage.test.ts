// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// Inspect the actual application config without starting Vite or rendering
// routes. Keep the prerender allowlist and publishing preconditions explicit.
const captured = vi.hoisted(() => ({ config: undefined as unknown, pwaOptions: undefined as unknown }));
vi.mock("@lovable.dev/vite-tanstack-config", () => ({
  defineConfig: (config: unknown) => { captured.config = config; return config; },
}));
vi.mock("vite-plugin-pwa", () => ({ VitePWA: (options: unknown) => { captured.pwaOptions = options; return { name: "test-pwa" }; } }));
vi.mock("vite", () => ({ loadEnv: () => ({}) }));

describe("static homepage publication safeguards", () => {
  it("prerenders only the public homepage, never private routes", async () => {
    await import("../../vite.config");
    const config = captured.config as {
      tanstackStart?: { pages?: unknown; prerender?: unknown };
    };
    expect(config.tanstackStart?.pages).toEqual([{ path: "/" }]);
    expect(config.tanstackStart?.prerender).toMatchObject({
      enabled: true,
      autoStaticPathsDiscovery: false,
      crawlLinks: false,
    });
    const pwa = captured.pwaOptions as {
      outDir?: string;
      workbox?: { additionalManifestEntries?: Array<{ url: string; revision?: string | null }> };
    };
    expect(pwa.outDir).toBe(".output/public");
    expect(pwa.workbox?.additionalManifestEntries).toEqual(
      expect.arrayContaining([expect.objectContaining({ url: "/", revision: expect.any(String) })]),
    );
  });

  it("uses a publishing plugin version that supports static documents", () => {
    const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
    const version = pkg.devDependencies["@lovable.dev/vite-tanstack-config"];
    const match = version.match(/^(\d+)\.(\d+)\.(\d+)$/);
    expect(match, "Pin the static publishing plugin to an exact supported version").not.toBeNull();
    if (!match) return;
    const [, major, minor] = match.map(Number);
    expect(major > 2 || (major === 2 && minor >= 20)).toBe(true);
  });

  it("has no public HTML file that would collide with the generated homepage", () => {
    expect(existsSync(new URL("../../public/index.html", import.meta.url))).toBe(false);
  });
});