import { createFileRoute, Link } from "@tanstack/react-router";
import { Heart, ArrowRight } from "lucide-react";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { ProductCard } from "@/components/veggie/ProductCard";
import { useWishlist } from "@/lib/store";
import { useHydrated } from "@/hooks/use-hydrated";
import { getProduct } from "@/lib/veggie-data";

export const Route = createFileRoute("/wishlist")({
  component: WishlistPage,
  head: () => ({ meta: [{ title: "Saved · VeggieDoor" }, { name: "robots", content: "noindex" }] }),
});

function WishlistPage() {
  const slugs = useWishlist((s) => s.slugs);
  const hydrated = useHydrated();
  const products = slugs
    .map((s) => getProduct(s))
    .filter((p): p is NonNullable<ReturnType<typeof getProduct>> => Boolean(p));

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-12 md:py-16">
        <div className="mb-10 flex items-end justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
              Your favorites
            </p>
            <h1 className="mt-2 font-serif text-5xl md:text-6xl font-normal text-foreground tracking-[-0.02em] leading-[0.95]">
              Saved for later
            </h1>
          </div>
        </div>
        {hydrated && products.length === 0 ? (
          <div className="rounded-3xl border border-border/60 bg-card p-12 text-center">
            <span className="mx-auto grid size-20 place-items-center rounded-full bg-muted text-muted-foreground">
              <Heart className="size-8" />
            </span>
            <h2 className="mt-6 font-serif text-3xl text-foreground">No saves yet</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Tap the heart on any product to save it here for later.
            </p>
            <Link
              to="/category/$slug"
              params={{ slug: "seasonal" }}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground"
            >
              Browse produce <ArrowRight className="size-4" />
            </Link>
          </div>
        ) : products.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map((p, i) => (
              <ProductCard key={p.slug} product={p} index={i} />
            ))}
          </div>
        ) : null}
      </main>
      <Footer />
    </div>
  );
}
