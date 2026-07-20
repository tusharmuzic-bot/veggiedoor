import { Link, useNavigate } from "@tanstack/react-router";
import { ShoppingBasket, Sparkles, Heart, User, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Leaf, Sparkle, Carrot, Plus, FileArrowDown } from "@phosphor-icons/react";
import { searchProducts } from "@/lib/veggie-data";
import { CATEGORIES, PRODUCTS } from "@/lib/veggie-data";
import { GooeySearch } from "./GooeySearch";
import { SearchModal, type SearchResult } from "./SearchModal";

export function Header() {
  const navigate = useNavigate();
  const [modalOpen, setModalOpen] = useState(false);
  const [query, setQuery] = useState("");

  const results = useMemo<SearchResult[]>(() => {
    const list = query.trim() ? searchProducts(query) : PRODUCTS.slice(0, 6);
    return list.map((p) => ({
      name: p.name,
      meta: `$${p.price.toFixed(2)} · ${p.tagline}`,
      avatar: p.image,
      href: `/product/${p.slug}`,
    }));
  }, [query]);

  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-xl">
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
            onSearch={(query) => searchProducts(query).map((p) => p.name)}
            onSelect={(name) => {
              const match = searchProducts(name)[0];
              if (match) navigate({ to: "/product/$slug", params: { slug: match.slug } });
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
          <button aria-label="Wishlist" className="hidden sm:grid size-11 place-items-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors focus-visible:ring-2 focus-visible:ring-primary/40">
            <Heart className="size-4" />
          </button>
          <button aria-label="Account" className="hidden sm:grid size-11 place-items-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors focus-visible:ring-2 focus-visible:ring-primary/40">
            <User className="size-4" />
          </button>
          <button className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2">
            <ShoppingBasket className="size-4" />
            <span className="hidden xs:inline sm:inline">Basket · 0</span>
            <span className="sr-only sm:hidden">Basket, 0 items</span>
          </button>
        </div>
      </div>
      <SearchModal
        modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        placeholder="Search vegetables, fruits, herbs…"
        onQueryChange={setQuery}
        results={results}
        onSelectResult={(r) => {
          const match = searchProducts(r.name)[0];
          if (match) {
            setModalOpen(false);
            navigate({ to: "/product/$slug", params: { slug: match.slug } });
          }
        }}
        tags={[
          { label: "Seasonal", icon: <Sparkle className="h-4 w-4" /> },
          { label: "Organic", icon: <Leaf className="h-4 w-4" /> },
          { label: "Exotic", icon: <Carrot className="h-4 w-4" /> },
        ]}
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