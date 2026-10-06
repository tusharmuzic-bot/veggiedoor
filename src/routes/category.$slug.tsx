import { breadcrumbLd } from "@/lib/seo-head";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  ArrowLeft,
  SlidersHorizontal,
  Salad,
  Carrot,
  Sprout,
  Grape,
  Apple,
  Flower2,
  Wheat,
  Leaf,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { ProductCard } from "@/components/veggie/ProductCard";
import type { Product } from "@/lib/veggie-data";
import { CATEGORIES, getCategory, PRODUCTS, productsByCategory } from "@/lib/veggie-data";

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  leafy: Salad,
  root: Carrot,
  seasonal: Wheat,
  organic: Sprout,
  exotic: Grape,
  fruits: Apple,
  herbs: Leaf,
  essentials: Flower2,
};

export const Route = createFileRoute("/category/$slug")({
  loader: ({ params }) => {
    const category = getCategory(params.slug);
    if (!category) throw notFound();
    let items = productsByCategory(params.slug);
    // Fallback for lightly-populated categories: show the full catalog so page is never empty.
    if (items.length === 0) items = PRODUCTS;
    return { category, items };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.category.name} — VeggieDoor` },
          {
            name: "description",
            content: `Shop ${loaderData.category.name.toLowerCase()} at VeggieDoor — ${loaderData.category.short}. Farm-fresh, hand-picked from certified growers with same-day delivery and an AI nutrition assistant on every product.`,
          },
          { property: "og:title", content: `${loaderData.category.name} — VeggieDoor` },
          {
            property: "og:description",
            content: `${loaderData.category.short} Browse ${loaderData.items.length} farm-fresh picks in the ${loaderData.category.name} collection with same-day delivery from VeggieDoor.`,
          },
          {
            property: "og:url",
            content: `https://www.veggiedoor.com/category/${loaderData.category.slug}`,
          },
          { property: "og:type", content: "website" },
          { name: "twitter:card", content: "summary_large_image" },
          { name: "twitter:title", content: `${loaderData.category.name} — VeggieDoor` },
          {
            name: "twitter:description",
            content: `${loaderData.category.short} Browse ${loaderData.items.length} farm-fresh picks with same-day delivery from VeggieDoor.`,
          },
        ]
      : [],
    links: loaderData
      ? [
          {
            rel: "canonical",
            href: `https://www.veggiedoor.com/category/${loaderData.category.slug}`,
          },
        ]
      : [],
    scripts: loaderData
      ? [
          breadcrumbLd([
            { name: "Home", path: "/" },
            { name: "Shop", path: "/shop" },
            { name: loaderData.category.name, path: `/category/${loaderData.category.slug}` },
          ]),
          {
            type: "application/ld+json",
            children: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "CollectionPage",
              name: loaderData.category.name,
              url: `https://www.veggiedoor.com/category/${loaderData.category.slug}`,
              description: loaderData.category.short,
            }),
          },
        ]
      : [],
  }),
  component: CategoryPage,
  errorComponent: ({ error }) => (
    <div className="min-h-screen grid place-items-center p-6 text-center">
      <div>
        <h1 className="text-xl font-semibold">Couldn't load category</h1>
        <p className="text-sm text-muted-foreground mt-2">
          {error instanceof Error ? error.message : String(error)}
        </p>
        <Link to="/" className="mt-4 inline-block text-primary underline">
          Back home
        </Link>
      </div>
    </div>
  ),
  notFoundComponent: () => (
    <div className="min-h-screen grid place-items-center p-6 text-center">
      <div>
        <h1 className="font-serif text-3xl">Category not found</h1>
        <Link to="/" className="mt-4 inline-block text-primary underline">
          Back to market
        </Link>
      </div>
    </div>
  ),
});

type SortKey = "featured" | "price-asc" | "price-desc" | "rating";

function CategoryPage() {
  const { category, items } = Route.useLoaderData();
  const Icon = CATEGORY_ICONS[category.slug] ?? Leaf;
  const [organicOnly, setOrganicOnly] = useState(false);
  const [inSeason, setInSeason] = useState(false);
  const [sort, setSort] = useState<SortKey>("featured");

  const filtered = useMemo(() => {
    let list = items.slice();
    if (organicOnly) list = list.filter((p: Product) => p.organic);
    if (inSeason) list = list.filter((p: Product) => p.seasonal);
    switch (sort) {
      case "price-asc":
        list.sort((a: Product, b: Product) => a.price - b.price);
        break;
      case "price-desc":
        list.sort((a: Product, b: Product) => b.price - a.price);
        break;
      case "rating":
        list.sort((a: Product, b: Product) => b.rating - a.rating);
        break;
    }
    return list;
  }, [items, organicOnly, inSeason, sort]);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main>
        <section className="mx-auto max-w-7xl px-4 sm:px-6 py-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" /> Back
          </Link>
          <div
            className={`mt-6 rounded-3xl bg-gradient-to-br ${category.gradient} p-8 md:p-12 ring-1 ring-border/70`}
          >
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-6">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
                  Category
                </p>
                <h1 className="mt-2 font-serif text-4xl md:text-6xl font-black text-foreground tracking-tight">
                  {category.name}
                </h1>
                <p className="mt-3 max-w-xl text-muted-foreground text-base">{category.short}</p>
              </div>
              <div className="shrink-0 grid size-20 md:size-28 place-items-center rounded-3xl bg-background/60 backdrop-blur ring-1 ring-border/60">
                <Icon className="size-10 md:size-14 text-primary" aria-hidden />
              </div>
            </div>
          </div>

          <div className="mt-10 flex gap-2 overflow-x-auto scrollbar-hide">
            {CATEGORIES.map((c) => (
              <Link
                key={c.slug}
                to="/category/$slug"
                params={{ slug: c.slug }}
                className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-medium ring-1 transition-colors ${
                  c.slug === category.slug
                    ? "bg-primary text-primary-foreground ring-primary"
                    : "bg-card text-foreground ring-border hover:ring-primary/40"
                }`}
              >
                {c.name}
              </Link>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/60 bg-card p-4">
            <div className="flex items-center gap-2 text-sm">
              <SlidersHorizontal className="size-4 text-muted-foreground" />
              <span className="text-muted-foreground">{filtered.length} products</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <FilterChip active={organicOnly} onClick={() => setOrganicOnly((v) => !v)}>
                Organic only
              </FilterChip>
              <FilterChip active={inSeason} onClick={() => setInSeason((v) => !v)}>
                In season
              </FilterChip>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="featured">Featured</option>
                <option value="price-asc">Price: Low → High</option>
                <option value="price-desc">Price: High → Low</option>
                <option value="rating">Top rated</option>
              </select>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {filtered.map((p: Product, i: number) => (
              <ProductCard key={p.slug} product={p} index={i} />
            ))}
          </div>
          {filtered.length === 0 && (
            <p className="mt-12 text-center text-sm text-muted-foreground">
              No products match these filters.
            </p>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition-colors ${
        active
          ? "bg-primary text-primary-foreground ring-primary"
          : "bg-background text-foreground ring-border hover:ring-primary/40"
      }`}
    >
      {children}
    </button>
  );
}
