// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";
import { loadEnv } from "vite";
import path from "node:path";

// Load ALL env vars into process.env for server routes (not just VITE_).
// The base config already handles VITE_ vars for the client bundle.
const serverEnv = loadEnv(process.env.NODE_ENV ?? "development", process.cwd(), "");
Object.assign(process.env, serverEnv);

export default defineConfig({
  tanstackStart: {
    // Only the user-agnostic homepage is static; account, checkout and admin
    // routes must keep their request-time authentication and data boundaries.
    pages: [{ path: "/" }],
    prerender: { enabled: true, autoStaticPathsDiscovery: false, crawlLinks: false },
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    define: {
      '__BUILD_TIMESTAMP__': JSON.stringify(new Date().toISOString()),
    },
    build: {
      // Emit source maps so client + SSR stack traces from error reporting
      // resolve back to original TypeScript. `hidden` keeps the
      // //# sourceMappingURL comment out of shipped bundles so the maps are
      // not advertised to end users, while CI still archives the .map files.
      sourcemap: "hidden",
    },
    resolve: {
      alias: {
        // React Email's htmlparser2 needs entities v4.5.0 — force it over any nested newer copy.
        "entities/lib/decode.js": path.resolve(
          process.cwd(),
          "node_modules/entities/lib/decode.js",
        ),
        "entities/lib/encode.js": path.resolve(
          process.cwd(),
          "node_modules/entities/lib/encode.js",
        ),
        entities: path.resolve(process.cwd(), "node_modules/entities"),
      },
    },
  },
  plugins: [
    VitePWA({
      // Generated service worker with autoUpdate flow. Registration itself is
      // guarded in src/lib/pwa.ts so we never install a SW in Lovable preview.
      registerType: "autoUpdate",
      outDir: ".output/public",
      injectRegister: null,
      devOptions: { enabled: false },
      filename: "sw.js",
      // No manifest here — public/manifest.webmanifest is already served.
      manifest: false,
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,ico,webp,woff2}"],
        additionalManifestEntries: [{ url: "/", revision: new Date().toISOString() }],
        cleanupOutdatedCaches: true,
        navigateFallback: "/",
        // Offline HTML is only the public, user-agnostic homepage. Never
        // substitute it for checkout, account, rider or admin navigation.
        navigateFallbackAllowlist: [/^\/$/],
        runtimeCaching: [
          {
            urlPattern: ({ request, url }) =>
              request.mode === "navigate" &&
              url.origin === self.location.origin &&
              url.pathname === "/",
            handler: "NetworkFirst",
            options: {
              cacheName: "vd-public-homepage-v1",
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 1, maxAgeSeconds: 60 * 60 * 24 },
            },
          },
          {
            urlPattern: ({ url }) =>
              url.origin === self.location.origin && /\/assets\//.test(url.pathname),
            handler: "CacheFirst",
            options: {
              cacheName: "vd-assets",
              expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
          {
            urlPattern: ({ url }) => /^https:\/\/fonts\.(gstatic|googleapis)\.com/.test(url.href),
            handler: "CacheFirst",
            options: {
              cacheName: "vd-fonts",
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
    }),
  ],
});
