import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { ProductCard } from "@/components/veggie/ProductCard";
import type { Product } from "@/lib/veggie-data";
import { CATEGORIES, getCategory, PRODUCTS, productsByCategory } from "@/lib/veggie-data";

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
          { name: "description", content: `Shop ${loaderData.category.name.toLowerCase()} — ${loaderData.category.short}. Farm-fresh, same-day delivery.` },
          { property: "og:title", content: `${loaderData.category.name} — VeggieDoor` },
          { property: "og:description", content: loaderData.category.short },
        ]
      : [],
  }),
  component: CategoryPage,
  errorComponent: ({ error }) => (
    <div className="min-h-screen grid place-items-center p-6 text-center">
      <div>
        <h1 className="text-xl font-semibold">Couldn't load category</h1>
        <p className="text-sm text-muted-foreground mt-2">{String(error.message ?? error)}</p>
        <Link to="/" className="mt-4 inline-block text-primary underline">Back home</Link>
      </div>
    </div>
  ),
  notFoundComponent: () => (
    <div className="min-h-screen grid place-items-center p-6 text-center">
      <div>
        <h1 className="font-[Fraunces] text-3xl">Category not found</h1>
        <Link to="/" className="mt-4 inline-block text-primary underline">Back to market</Link>
      </div>
    </div>
  ),
});

function CategoryPage() {
  const { category, items } = Route.useLoaderData();
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Back
        </Link>
        <div className={`mt-6 rounded-3xl bg-gradient-to-br ${category.gradient} p-8 md:p-12 ring-1 ring-border/70`}>
          <div className="flex items-start justify-between gap-6 flex-wrap">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">Category</p>
              <h1 className="mt-2 font-[Fraunces] text-4xl md:text-5xl font-semibold text-foreground">{category.name}</h1>
              <p className="mt-3 max-w-xl text-muted-foreground">{category.short}</p>
            </div>
            <div className="text-7xl md:text-8xl" aria-hidden>{category.emoji}</div>
          </div>
        </div>

        <div className="mt-10 flex items-center justify-between">
          <p className="text-sm text-muted-foreground">{items.length} products</p>
          <div className="flex gap-2 overflow-x-auto">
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
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((p: Product) => <ProductCard key={p.slug} product={p} />)}
        </div>
      </section>
      <Footer />
    </div>
  );
}