import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Heart, Search, ShoppingBag, Share2, Trash2, ArrowRight, X } from "lucide-react";
import { toast } from "sonner";
import { AccountShell, GlassPanel } from "@/components/veggie/AccountShell";
import { useWishlist, useCart } from "@/lib/store";
import { useHydrated } from "@/hooks/use-hydrated";
import { useWishlistSync } from "@/hooks/use-wishlist-sync";
import { getProduct, formatINR, priceFor } from "@/lib/veggie-data";

export const Route = createFileRoute("/_authenticated/account/wishlist")({
  component: WishlistPage,
  head: () => ({
    meta: [{ title: "Wishlist · VeggieDoor" }, { name: "robots", content: "noindex" }],
  }),
});

function WishlistPage() {
  useWishlistSync();
  const hydrated = useHydrated();
  const slugs = useWishlist((s) => s.slugs);
  const toggle = useWishlist((s) => s.toggle);
  const clear = useWishlist((s) => s.clear);
  const addToCart = useCart((s) => s.add);
  const [query, setQuery] = useState("");

  const products = useMemo(
    () =>
      slugs
        .map(getProduct)
        .filter((p): p is NonNullable<ReturnType<typeof getProduct>> => Boolean(p)),
    [slugs],
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q),
    );
  }, [products, query]);

  function moveToCart(slug: string) {
    const p = getProduct(slug);
    if (!p) return;
    addToCart(slug);
    toggle(slug);
    toast.success(`${p.name} moved to cart`);
  }

  function moveAllToCart() {
    let count = 0;
    for (const p of products) {
      addToCart(p.slug);
      count++;
    }
    clear();
    toast.success(`${count} items moved to cart`);
  }

  async function share() {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/wishlist?items=${encodeURIComponent(slugs.join(","))}`
        : "";
    const text = `My VeggieDoor wishlist (${slugs.length} items)`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "My VeggieDoor wishlist", text, url });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        toast.success("Wishlist link copied");
      }
    } catch {
      /* user cancelled */
    }
  }

  return (
    <AccountShell
      title="Wishlist"
      description="Your saved-for-later basket. Syncs across every device you sign in on."
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search saved items"
            className="w-full rounded-full border border-border/60 bg-card pl-9 pr-9 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 grid size-6 place-items-center rounded-full text-muted-foreground hover:bg-muted"
              aria-label="Clear search"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        <button
          onClick={share}
          disabled={products.length === 0}
          className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card px-3.5 py-2 text-xs font-semibold hover:bg-muted disabled:opacity-50"
        >
          <Share2 className="size-3.5" /> Share
        </button>
        <button
          onClick={moveAllToCart}
          disabled={products.length === 0}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
        >
          <ShoppingBag className="size-3.5" /> Move all to cart
        </button>
      </div>

      {!hydrated ? null : products.length === 0 ? (
        <GlassPanel className="text-center py-14">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-muted text-muted-foreground">
            <Heart className="size-7" />
          </span>
          <p className="mt-4 font-serif text-2xl">No saves yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Tap the heart on any product to save it here for later.
          </p>
          <Link
            to="/shop"
            search={{ q: undefined, category: undefined, mode: "instant" }}
            className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
          >
            Browse produce <ArrowRight className="size-4" />
          </Link>
        </GlassPanel>
      ) : filtered.length === 0 ? (
        <GlassPanel className="text-center text-sm text-muted-foreground">
          No saved items match "{query}".
        </GlassPanel>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {filtered.map((p) => {
            const price = priceFor(p, p.defaultWeight);
            return (
              <li
                key={p.slug}
                className="group rounded-2xl border border-border/60 bg-card/60 p-4 hover:border-primary/40 transition-colors"
              >
                <div className="flex items-center gap-3">
                  {p.image && (
                    <img src={p.image} alt="" className="size-16 rounded-xl object-cover" />
                  )}
                  <div className="min-w-0 flex-1">
                    <Link
                      to="/product/$slug"
                      params={{ slug: p.slug }}
                      className="block font-serif text-lg text-foreground truncate hover:text-primary"
                    >
                      {p.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {formatINR(price)} · {p.defaultWeight} g
                    </p>
                  </div>
                  <button
                    onClick={() => toggle(p.slug)}
                    aria-label="Remove from wishlist"
                    className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => moveToCart(p.slug)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-primary/10 text-primary px-3 py-2 text-xs font-semibold hover:bg-primary/15"
                  >
                    <ShoppingBag className="size-3.5" /> Move to cart
                  </button>
                  <Link
                    to="/product/$slug"
                    params={{ slug: p.slug }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-border/60 bg-card px-3 py-2 text-xs font-semibold hover:bg-muted"
                  >
                    View
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </AccountShell>
  );
}
