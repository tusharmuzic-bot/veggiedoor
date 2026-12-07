// @vitest-environment node
import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/catalog.functions", () => ({
  getPublicCatalog: vi.fn(async () => ({
    products: [{ price: 120 }, { price: 1, category_id: "staging" }],
    categories: [{ id: "staging", name: "Staging Test Produce" }],
  })),
}));
vi.mock("@/lib/site-content.functions", () => ({
  getSiteBundle: vi.fn(async () => ({ content: { headline: "Current CMS content" } })),
}));

import { getPublicCatalog } from "@/lib/catalog.functions";
import { getSiteBundle } from "@/lib/site-content.functions";
import { catalogQueryOptions, refreshPublicHomepage, siteBundleQueryOptions } from "./public-shop-queries";

describe("static homepage freshness", () => {
  it("replaces even a recent build snapshot with current public data", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    client.setQueryData(["public-catalog"], { products: [{ price: 90 }] });
    client.setQueryData(["site-bundle"], { content: { headline: "Build snapshot" } });

    await refreshPublicHomepage(client);

    expect(getPublicCatalog).toHaveBeenCalledTimes(1);
    expect(getSiteBundle).toHaveBeenCalledTimes(1);
    expect(client.getQueryData(["public-catalog"])).toEqual({ products: [{ price: 120 }], categories: [] });
    expect(client.getQueryData(["site-bundle"])).toEqual({ content: { headline: "Current CMS content" } });
    expect(client.getQueryCache().getAll().map((query) => query.queryKey)).toEqual([
      ["public-catalog"], ["site-bundle"],
    ]);
    client.clear();
  });

  it("keeps public pages renderable when both read-only data services fail", async () => {
    vi.mocked(getPublicCatalog).mockRejectedValueOnce(new TypeError("fetch failed"));
    vi.mocked(getSiteBundle).mockRejectedValueOnce(new TypeError("fetch failed"));
    const client = new QueryClient();

    await expect(client.ensureQueryData(catalogQueryOptions)).resolves.toEqual({
      products: [],
      categories: [],
    });
    await expect(client.ensureQueryData(siteBundleQueryOptions)).resolves.toEqual({
      sections: [],
      content: {},
      testimonials: [],
      faqs: [],
      offers: [],
      menus: {},
      legalIndex: [],
      settings: {},
      announcements: [],
    });

    client.clear();
  });
});