import { Link, useNavigate } from "@tanstack/react-router";
import { Search, ShoppingBasket, Sparkles, Heart, User } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { searchProducts } from "@/lib/veggie-data";

export function Header() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const deferredQ = useDeferredValue(q);
  const results = useMemo(
    () => (deferredQ.trim() ? searchProducts(deferredQ) : []),
    [deferredQ],
  );

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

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
        <div ref={wrapRef} className="hidden lg:flex flex-1 max-w-md relative">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={q}
              onChange={(e) => { setQ(e.target.value); setOpen(true); }}
              onFocus={() => setOpen(true)}
              placeholder="Search heirloom tomatoes, kale…"
              className="w-full rounded-full border border-border/60 bg-muted/60 py-2 pl-10 pr-4 text-sm outline-none transition-all focus:border-primary/40 focus:bg-card focus:ring-2 focus:ring-primary/15"
            />
          </div>
          {open && results.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-2 max-h-96 overflow-auto rounded-2xl border border-border/70 bg-card p-2 shadow-[var(--shadow-card)] z-50">
              {results.map((r) => (
                <button
                  key={r.slug}
                  onClick={() => { setOpen(false); setQ(""); navigate({ to: "/product/$slug", params: { slug: r.slug } }); }}
                  className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-muted"
                >
                  <img src={r.image} alt="" className="size-10 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground truncate">{r.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{r.tagline}</p>
                  </div>
                  <span className="text-sm font-semibold text-primary shrink-0">${r.price.toFixed(2)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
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
    </header>
  );
}