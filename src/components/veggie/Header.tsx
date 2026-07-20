import { Link, useNavigate } from "@tanstack/react-router";
import { ShoppingBasket, Sparkles, Heart, User, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Sparkle, Plus, FileArrowDown } from "@phosphor-icons/react";
import { searchProductsRanked, getProduct, BESTSELLERS, formatINR, basePriceINR } from "@/lib/veggie-data";
import { CATEGORIES, PRODUCTS } from "@/lib/veggie-data";
import { GooeySearch } from "./GooeySearch";
import { SearchModal, type SearchResult, type RecentQuery } from "./SearchModal";
import { ThemeToggle } from "./ThemeToggle";
import { CartSheet } from "./CartSheet";
import { useCart } from "@/lib/store";

const RECENT_KEY = "veggiedoor:recent-searches";
const RECENT_LIMIT = 6;

function loadRecent(): RecentQuery[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((r) => typeof r?.query === "string") : [];
  } catch {
    return [];
  }
}

export function Header() {
  const navigate = useNavigate();
  const [modalOpen, setModalOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState<RecentQuery[]>([]);
  const [mounted, setMounted] = useState(false);
  const cartCount = useCart((s) => s.items.reduce((n, i) => n + i.qty, 0));

  useEffect(() => {
    setRecent(loadRecent());
    setMounted(true);
  }, []);

  const persistRecent = useCallback((next: RecentQuery[]) => {
    setRecent(next);
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable — silent */
    }
  }, []);

  const pushRecent = useCallback(
    (q: string) => {
      const clean = q.trim();
      if (!clean) return;
      const next = [
        { query: clean, at: Date.now() },
        ...recent.filter((r) => r.query.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, RECENT_LIMIT);
      persistRecent(next);
    },
    [recent, persistRecent],
  );

  const clearRecent = useCallback(() => persistRecent([]), [persistRecent]);

  const results = useMemo<SearchResult[]>(() => {
    const list = query.trim()
      ? searchProductsRanked(query).map((h) => h.product)
      : PRODUCTS.slice(0, 6);
    return list.map((p) => ({
      name: p.name,
      meta: `${formatINR(basePriceINR(p))} · ${p.tagline}`,
      avatar: p.image,
      href: `/product/${p.slug}`,
      category: p.category,
    }));
  }, [query]);

  // "Closest matches" in the empty state — best-selling picks the user is
  // likely to click when their exact query yields nothing.
  const fallbackResults = useMemo<SearchResult[]>(
    () =>
      BESTSELLERS.slice(0, 4).map((p) => ({
        name: p.name,
        meta: `${formatINR(basePriceINR(p))} · ${p.tagline}`,
        avatar: p.image,
        href: `/product/${p.slug}`,
        category: p.category,
      })),
    [],
  );

  const trendingQueries = useMemo(
    () => ["Alphonso mango", "Tuscan kale", "Blueberries", "Fresh basil", "Ginger root"],
    [],
  );

  const goToProductByName = useCallback(
    (name: string) => {
      const hit = searchProductsRanked(name, 1)[0];
      if (!hit) return false;
      navigate({ to: "/product/$slug", params: { slug: hit.product.slug } });
      return true;
    },
    [navigate],
  );

  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-8 min-w-0">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <span className="grid size-8 place-items-center rounded-xl bg-gradient-to-br from-primary to-primary-glow text-primary-foreground shadow-[var(--shadow-soft)]">
              <Sparkles className="size-4" />
            </span>
            <span className="font-serif text-2xl font-normal tracking-tight text-primary leading-none">
              VeggieDoor
            </span>
          </Link>
          <nav aria-label="Primary" className="hidden md:flex gap-7 text-sm font-medium text-muted-foreground">
            <Link to="/" className="hover:text-foreground transition-colors focus-visible:text-foreground">Market</Link>
            <Link to="/category/$slug" params={{ slug: "seasonal" }} className="hover:text-foreground transition-colors">Seasonal</Link>
            <Link to="/category/$slug" params={{ slug: "organic" }} className="hover:text-foreground transition-colors">Organic</Link>
            <Link to="/category/$slug" params={{ slug: "fruits" }} className="hover:text-foreground transition-colors">Fruits</Link>
            <Link to="/category/$slug" params={{ slug: "exotic" }} className="hover:text-foreground transition-colors">Exotic</Link>
          </nav>
        </div>
        <div className="hidden lg:flex items-center">
          <GooeySearch
            placeholder="Search kale, mango…"
            buttonLabel="Search"
            onSearch={(q) => searchProductsRanked(q, 5).map((h) => h.product.name)}
            onSelect={(name) => {
              if (goToProductByName(name)) pushRecent(name);
            }}
          />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setModalOpen(true)}
            aria-label="Open command search"
            className="hidden md:inline-flex items-center gap-2 rounded-full border border-border/60 bg-muted/50 px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <Search className="size-3.5" />
            <span>Quick search</span>
            <kbd className="ml-1 rounded-md border border-border/60 bg-background/70 px-1.5 py-0.5 text-[10px]">⌘K</kbd>
          </button>
          <ThemeToggle />
          <Link to="/wishlist" aria-label="Wishlist" className="hidden sm:grid size-11 place-items-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors focus-visible:ring-2 focus-visible:ring-primary/40">
            <Heart className="size-4" />
          </Link>
          <Link to="/auth" aria-label="Account" className="hidden sm:grid size-11 place-items-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors focus-visible:ring-2 focus-visible:ring-primary/40">
            <User className="size-4" />
          </Link>
          <button onClick={() => setCartOpen(true)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2">
            <ShoppingBasket className="size-4" />
            <span>Basket · {mounted ? cartCount : 0}</span>
          </button>
        </div>
      </div>
      <CartSheet open={cartOpen} onOpenChange={setCartOpen} />
      <SearchModal
        modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        placeholder="Search vegetables, fruits, herbs…"
        onQueryChange={setQuery}
        results={results}
        fallbackResults={fallbackResults}
        trendingQueries={trendingQueries}
        persistHighlightKey="veggiedoor:search-modal-highlight"
        categoryFilters={CATEGORIES.map((c) => ({
          label: c.name,
          slug: c.slug,
          icon: <Sparkle className="h-3 w-3" />,
        }))}
        recent={recent}
        onSelectRecent={(q) => setQuery(q)}
        onClearRecent={clearRecent}
        onSubmitQuery={(q) => {
          if (goToProductByName(q)) {
            pushRecent(q);
            setModalOpen(false);
          }
        }}
        onSelectResult={(r) => {
          const slug = r.href?.replace(/^\/product\//, "");
          const product = slug ? getProduct(slug) : undefined;
          if (product) {
            pushRecent(product.name);
            setModalOpen(false);
            navigate({ to: "/product/$slug", params: { slug: product.slug } });
          }
        }}
        tags={[]}
        quickActions={CATEGORIES.slice(0, 3).map((c) => ({
          label: `Browse ${c.name}`,
          icon: <Plus className="h-[15px] w-[15px]" />,
          shortcut: c.slug[0]?.toUpperCase(),
          onClick: () => {
            setModalOpen(false);
            navigate({ to: "/category/$slug", params: { slug: c.slug } });
          },
        }))}
        files={[
          { name: "Seasonal harvest guide", ext: ".pdf", icon: <FileArrowDown className="h-[15px] w-[15px]" />, verified: true },
        ]}
      />
    </header>
  );
}