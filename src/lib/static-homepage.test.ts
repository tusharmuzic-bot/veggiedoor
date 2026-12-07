// @vitest-environment node
import { existsSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// Inspect the actual application config without starting Vite or rendering
// routes. Keep the prerender allowlist and publishing preconditions explicit.
const captured = vi.hoisted(() => ({ pwaOptions: undefined as unknown }));
vi.mock("@tanstack/react-start/plugin/vite", () => ({ tanstackStart: () => ({ name: "test-start" }) }));
vi.mock("@tailwindcss/vite", () => ({ default: () => ({ name: "test-tailwind" }) }));
vi.mock("@vitejs/plugin-react", () => ({ default: () => ({ name: "test-react" }) }));
vi.mock("vite-tsconfig-paths", () => ({ default: () => ({ name: "test-paths" }) }));
vi.mock("nitro/vite", () => ({ nitro: () => ({ name: "test-nitro" }) }));
vi.mock("vite-plugin-pwa", () => ({ VitePWA: (options: unknown) => { captured.pwaOptions = options; return { name: "test-pwa" }; } }));
vi.mock("vite", () => ({
  loadEnv: () => ({}),
  defineConfig: (configure: (env: { command: string; mode: string }) => unknown) =>
    configure({ command: "build", mode: "production" }),
}));

describe("static homepage publication safeguards", () => {
  it("prerenders only the public homepage, never private routes", async () => {
    const { startOptions } = await import("../../vite.config");
    expect(startOptions.pages).toEqual([{ path: "/" }]);
    expect(startOptions.prerender).toEqual({ enabled: true, autoStaticPathsDiscovery: false, crawlLinks: false });
    const pwa = captured.pwaOptions as {
      outDir?: string;
      workbox?: { additionalManifestEntries?: Array<{ url: string; revision?: string | null }> };
    };
    expect(pwa.outDir).toBe(".output/public");
    expect(pwa.workbox?.additionalManifestEntries).toEqual(
      expect.arrayContaining([expect.objectContaining({ url: "/", revision: expect.any(String) })]),
    );
  });

  it("has no public HTML file that would collide with the generated homepage", () => {
    expect(existsSync(new URL("../../public/index.html", import.meta.url))).toBe(false);
  });
});