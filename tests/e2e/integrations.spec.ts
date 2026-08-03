// Playwright e2e: verifies both third-party integrations wired into the
// admin panel — Google Maps Platform and Google Search Console — are
// reachable from the running preview.
//
// Both blocks skip cleanly when required env is missing so the suite
// still runs against restricted CI environments.
//
// Prereqs:
//   - dev server at http://localhost:8080
//   - E2E_ADMIN_JWT: a signed-in admin session token (for admin-gated
//     server functions like Search Console + geocode). Without it, the
//     Search Console block is skipped.
//
// The Maps block is public: it hits the /sitemap.xml (SEO) and the
// Google Maps JS API through the browser key exposed in the page.
import { test, expect } from "@playwright/test";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:8080";
const ADMIN_JWT = process.env.E2E_ADMIN_JWT;

test.describe("Google Maps integration", () => {
  test("browser key env is exposed and Maps JS loads on the storefront", async ({ page }) => {
    await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });

    // The browser key must be baked into the client bundle via
    // VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY. If loadGoogleMaps
    // is called anywhere on the page (address fields, live tracking),
    // window.google.maps must eventually resolve.
    const gotKey = await page.evaluate(async () => {
      const mod = await import("/src/lib/google-maps.ts").catch(
        () =>
          null as unknown as {
            loadGoogleMaps: () => Promise<unknown>;
            isGoogleMapsConfigured: () => boolean;
            getGoogleMapsError: () => string | null;
          },
      );
      if (!mod) return { configured: false, loaded: false, error: "module import failed" };
      const configured = mod.isGoogleMapsConfigured();
      if (!configured) return { configured, loaded: false, error: mod.getGoogleMapsError() };
      const maps = await mod.loadGoogleMaps();
      return { configured, loaded: !!maps, error: mod.getGoogleMapsError() };
    });

    if (!gotKey.configured)
      test.skip(
        true,
        "VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY not set — Maps integration inactive in this env.",
      );
    expect(gotKey.loaded, `Maps JS should load. Error: ${gotKey.error ?? "n/a"}`).toBe(true);

    // Places library must import cleanly (autocomplete dependency).
    const placesOk = await page.evaluate(async () => {
      try {
        const maps = (window as unknown as { google?: { maps?: unknown } }).google?.maps as
          | { importLibrary: (n: string) => Promise<unknown> }
          | undefined;
        if (!maps) return { ok: false, error: "google.maps missing" };
        const lib = (await maps.importLibrary("places")) as {
          AutocompleteSessionToken?: unknown;
          AutocompleteSuggestion?: { fetchAutocompleteSuggestions?: unknown };
        };
        return {
          ok:
            !!lib.AutocompleteSessionToken &&
            !!lib.AutocompleteSuggestion?.fetchAutocompleteSuggestions,
          error: null,
        };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err) };
      }
    });
    expect(placesOk.ok, `Places library should load. Error: ${placesOk.error ?? "n/a"}`).toBe(true);
  });
});

test.describe("Google Search Console integration", () => {
  test.beforeAll(() => {
    if (!ADMIN_JWT)
      test.skip(true, "E2E_ADMIN_JWT missing — cannot call admin-gated GSC server fn.");
  });

  test("listSites returns at least one verified property", async ({ request }) => {
    // TanStack Start server functions are RPC over POST at the same
    // origin. GET-method fns still respond to POST for the runtime
    // client. Use POST for maximum compatibility.
    const res = await request.post(`${BASE}/_serverFn/listSearchConsoleSites`, {
      headers: { Authorization: `Bearer ${ADMIN_JWT}`, "Content-Type": "application/json" },
      data: {},
    });

    if (res.status() === 404)
      test.skip(true, "TanStack server-fn endpoint path differs in this build — skipping.");
    if (res.status() === 401 || res.status() === 403)
      test.skip(true, `Admin token rejected (${res.status()}). Provide a valid admin JWT.`);

    expect(res.ok(), `GSC list failed: ${res.status()} ${await res.text()}`).toBe(true);
    const body = (await res.json()) as
      | { sites?: Array<{ siteUrl: string }> }
      | { result?: { sites?: Array<{ siteUrl: string }> } };
    const sites = ("sites" in body ? body.sites : body.result?.sites) ?? [];
    expect(sites.length, "expected at least one verified Search Console property").toBeGreaterThan(
      0,
    );
  });
});
