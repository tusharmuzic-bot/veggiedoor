import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import tsconfigPaths from "vite-tsconfig-paths";

export const startOptions = {
  pages: [{ path: "/" }],
  prerender: { enabled: true, autoStaticPathsDiscovery: false, crawlLinks: false },
  server: { entry: "server" },
  importProtection: {
    behavior: "error" as const,
    client: { files: ["**/server/**"], specifiers: ["server-only"] },
  },
};

// Nitro emits the Worker and TanStack Start expects a Node preview entry.
// The adapter is generated in dist, outside the deployed Worker and assets.
function prerenderWorker(publicVars: Record<string, string>): Plugin {
  return {
    name: "veggiedoor:prerender-worker",
    apply: "build",
    buildApp: {
      order: "post",
      async handler() {
        const workerEntry = "../../.output/server/index.mjs";
        await mkdir("dist/server", { recursive: true });
        await writeFile("dist/server/server.js", `
import worker from ${JSON.stringify(workerEntry)};

export default {
  fetch(request) {
    // The Node preview request has a read-only ip accessor. Nitro assigns to it.
    Object.defineProperty(request, "ip", { value: undefined, writable: true, configurable: true });
    const env = ${JSON.stringify(publicVars)};
    const context = { waitUntil() {}, passThroughOnException() {}, props: {} };
    return worker.fetch(request, env, context);
  },
};
`);
      },
    },
  };
}

function privateQaReports(): Plugin {
  return {
    name: "veggiedoor:private-qa-reports",
    configureServer(server) {
      const reportDir = path.resolve(server.config.root, "tests/e2e/qa-report");
      server.middlewares.use("/qa-report", (req, res) => {
        const remote = req.socket.remoteAddress;
        const route = req.url?.split("?", 1)[0];
        const isJson = route === "/qa-report.json";
        const isScreenshot = /^\/screenshots\/[\w-]+\.png$/.test(route ?? "");
        if (
          req.method !== "GET" ||
          !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(remote ?? "") ||
          !(isJson || isScreenshot) ||
          !route
        ) {
          res.statusCode = 404;
          res.end("Not found");
          return;
        }
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("X-Content-Type-Options", "nosniff");
        void readFile(path.join(reportDir, route.slice(1))).then(
          (body) => {
            res.setHeader("Content-Type", isJson ? "application/json" : "image/png");
            res.end(body);
          },
          () => {
            res.statusCode = 404;
            res.end("Not found");
          },
        );
      });
    },
  };
}

export default defineConfig(({ command, mode }) => {
  if (command === "build" && existsSync(path.resolve("public/qa-report"))) {
    throw new Error("Move private QA artifacts out of public/qa-report before building.");
  }
  const local = loadEnv(mode, process.cwd(), "");
  const productionBranch = process.env.VEGGIEDOOR_PRODUCTION_BRANCH || "codex/supabase-catalog-fix";
  const isCloudflarePreview = process.env.WORKERS_CI === "1" &&
    process.env.WORKERS_CI_BRANCH !== productionBranch;
  const previewVars = {
    SUPABASE_URL: process.env.PREVIEW_SUPABASE_URL || "https://preview-supabase.example.invalid",
    SUPABASE_PUBLISHABLE_KEY: process.env.PREVIEW_SUPABASE_PUBLISHABLE_KEY || "preview-placeholder",
  };
  const publicUrl = isCloudflarePreview ? previewVars.SUPABASE_URL :
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || local.SUPABASE_URL || local.VITE_SUPABASE_URL || "";
  const publicKey = isCloudflarePreview ? previewVars.SUPABASE_PUBLISHABLE_KEY :
    process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || local.SUPABASE_PUBLISHABLE_KEY || local.VITE_SUPABASE_PUBLISHABLE_KEY || "";
  if (isCloudflarePreview) {
    // Explicitly prevent the browser bundle from using production build values in a preview.
    process.env.VITE_SUPABASE_URL = publicUrl;
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY = publicKey;
    process.env.VITE_SUPABASE_PROJECT_ID = process.env.PREVIEW_SUPABASE_PROJECT_ID || "preview";
    process.env.VITE_GOOGLE_MAPS_BROWSER_KEY = process.env.PREVIEW_GOOGLE_MAPS_BROWSER_KEY || "";
  }
  // Only the public connection is needed when generating the homepage.
  // Admin and integration credentials are configured as Worker runtime secrets.
  if (publicUrl) process.env.SUPABASE_URL = publicUrl;
  if (publicKey) process.env.SUPABASE_PUBLISHABLE_KEY = publicKey;

  return {
    define: { __BUILD_TIMESTAMP__: JSON.stringify(new Date().toISOString()) },
    build: { sourcemap: "hidden" },
    server: {
      port: 8080,
      strictPort: true,
      fs: {
        deny: [
          ".env",
          ".env.*",
          "*.{crt,pem}",
          "**/.git/**",
          "**/tests/e2e/qa-report/**",
          "**/test-results/**",
          "**/playwright-report/**",
        ],
      },
    },
    css: { transformer: "lightningcss" },
    resolve: {
      alias: { "@": path.resolve("src") },
      dedupe: ["react", "react-dom", "@tanstack/react-query", "@tanstack/query-core"],
    },
    plugins: [
      privateQaReports(),
      tailwindcss(),
      tsconfigPaths({ projects: ["./tsconfig.json"] }),
      tanstackStart(startOptions),
      ...(command === "build" ? [nitro({
        preset: "cloudflare-module",
        cloudflare: {
          nodeCompat: true,
          deployConfig: true,
          wrangler: {
            name: "veggiedoor",
            keep_vars: true,
            vars: { SUPABASE_URL: publicUrl, SUPABASE_PUBLISHABLE_KEY: publicKey },
            previews: { vars: previewVars },
          },
        },
      }), prerenderWorker({ SUPABASE_URL: publicUrl, SUPABASE_PUBLISHABLE_KEY: publicKey })] : []),
      react(),
    VitePWA({
      // Generated service worker with autoUpdate flow. Registration itself is
      // guarded in src/lib/pwa.ts so preview and iframe pages stay uncached.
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
  };
});
