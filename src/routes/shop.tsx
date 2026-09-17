import { seoHead, breadcrumbLd } from "@/lib/seo-head";
import { createFileRoute, useSearch } from "@tanstack/react-router";
import { useDeferredValue, useMemo, useState } from "react";
import { Search, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { ProductCard } from "@/components/veggie/ProductCard";
import { CATEGORIES, PRODUCTS, searchProductsRanked, basePriceINR } from "@/lib/veggie-data";

type Sort = "featured" | "price-asc" | "price-desc" | "rating" | "name";
type Mode = "instant" | "scheduled";

export const Route = createFileRoute("/shop")({
  validateSearch: (s: Record<string, unknown>) => ({
    q: typeof s.q === "string" ? s.q : undefined,
    category: typeof s.category === "string" ? s.category : undefined,
    mode: s.mode === "scheduled" ? ("scheduled" as Mode) : ("instant" as Mode),
  }),
  component: ShopPage,
  head: () => ({
    ...seoHead({
      path: "/shop",
      title: "Shop fresh vegetables & fruits · VeggieDoor",
      description:
        "Browse VeggieDoor's full catalogue of farm-fresh vegetables, fruits and herbs. Filter by category, sort by price or rating, and add to your basket.",
    }),
    scripts: [
      breadcrumbLd([
        { name: "Home", path: "/" },
        { name: "Shop", path: "/shop" },
      ]),
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Shop fresh vegetables & fruits",
          url: "https://www.veggiedoor.com/shop",
          description:
            "VeggieDoor's full catalogue of farm-fresh vegetables, fruits, herbs and kitchen essentials.",
        }),
      },
    ],
  }),
});

function ShopPage() {
  const search = useSearch({ from: "/shop" });
  const [query, setQuery] = useState(search.q ?? "");
  const deferredQuery = useDeferredValue(query);
  const [category, setCategory] = useState<string | null>(search.category ?? null);
  const [sort, setSort] = useState<Sort>("featured");
  const [organicOnly, setOrganicOnly] = useState(false);

  const list = useMemo(() => {
    let out = deferredQuery.trim() ? searchProductsRanked(deferredQuery, 100).map((h) => h.product) : [...PRODUCTS];
    if (category) out = out.filter((p) => p.category === category);
    if (organicOnly) out = out.filter((p) => p.organic);
    switch (sort) {
      case "price-asc":
        out.sort((a, b) => basePriceINR(a) - basePriceINR(b));
        break;
      case "price-desc":
        out.sort((a, b) => basePriceINR(b) - basePriceINR(a));
        break;
      case "rating":
        out.sort((a, b) => b.rating - a.rating);
        break;
      case "name":
        out.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case "featured":
      default:
        out.sort((a, b) => Number(!!b.bestSeller) - Number(!!a.bestSeller));
    }
    return out;
  }, [deferredQuery, category, organicOnly, sort]);

  const scheduled = search.mode === "scheduled";

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-7xl px-3 pb-16 pt-6 sm:px-6 sm:pt-12">
        <header className="mb-6 sm:mb-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-muted-foreground">
            {scheduled ? (
              <>
                <Sparkles className="size-3" /> Scheduled delivery mode
              </>
            ) : (
              <>Farm-fresh catalogue</>
            )}
          </div>
          <h1 className="mt-3 font-serif text-3xl font-normal text-foreground sm:mt-4 sm:text-5xl md:text-6xl">
            {scheduled ? "Plan your next delivery" : "Shop everything fresh"}
          </h1>
          <p className="mt-3 text-muted-foreground max-w-2xl">
            {scheduled
              ? "Add items to your basket, then choose a date and time slot at checkout — morning, afternoon, evening or night."
              : "Browse the full catalogue. Add to basket and get it delivered in hours."}
          </p>
        </header>

        {/* Search + sort bar */}
        <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center">
          <div className="flex flex-1 items-center gap-2 rounded-full border border-border/60 bg-card px-4 py-2.5 shadow-[var(--shadow-card)]">
            <Search className="size-4 text-muted-foreground" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search vegetables, fruits, herbs…"
              className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              aria-label="Search products"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="rounded-full p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-3 py-2 text-sm">
              <input
                type="checkbox"
                checked={organicOnly}
                onChange={(e) => setOrganicOnly(e.target.checked)}
                className="accent-primary"
              />
              Organic only
            </label>
            <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-3 py-2 text-sm">
              <SlidersHorizontal className="size-4 text-muted-foreground" aria-hidden />
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
                className="bg-transparent text-sm outline-none"
                aria-label="Sort products"
              >
                <option value="featured">Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating">Top rated</option>
                <option value="name">Name (A–Z)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Category chips */}
        <div className="mb-8 -mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto no-scrollbar flex flex-nowrap sm:flex-wrap gap-2 pb-2">
          <button
            type="button"
            onClick={() => setCategory(null)}
            className={`rounded-full px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-all active:scale-95 ${
              category === null
                ? "bg-primary text-primary-foreground shadow-[var(--shadow-soft)]"
                : "border border-border/60 bg-card text-muted-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            All ({PRODUCTS.length})
          </button>
          {CATEGORIES.map((c) => {
            const count = PRODUCTS.filter((p) => p.category === c.slug).length;
            const active = category === c.slug;
            return (
              <button
                key={c.slug}
                type="button"
                onClick={() => setCategory(active ? null : c.slug)}
                className={`rounded-full px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-all active:scale-95 ${
                  active
                    ? "bg-primary text-primary-foreground shadow-[var(--shadow-soft)]"
                    : "border border-border/60 bg-card text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                {c.name} ({count})
              </button>
            );
          })}
        </div>


        {/* Results */}
        {list.length === 0 ? (
          <div className="rounded-3xl border border-border/60 bg-card p-16 text-center">
            <p className="text-lg font-semibold text-foreground">No products match your filters.</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Try clearing filters or searching for something else.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCategory(null);
                setOrganicOnly(false);
              }}
              className="mt-6 inline-flex items-center rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <>
            <p className="mb-4 text-sm text-muted-foreground">
              Showing {list.length} {list.length === 1 ? "product" : "products"}
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {list.map((p, i) => (
                <ProductCard key={p.slug} product={p} index={i} />
              ))}
            </div>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
