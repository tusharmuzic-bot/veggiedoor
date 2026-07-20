import { Link } from "@tanstack/react-router";
import { Search, ShoppingBasket, Sparkles } from "lucide-react";

export function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-8 min-w-0">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <span className="grid size-8 place-items-center rounded-xl bg-gradient-to-br from-primary to-primary-glow text-primary-foreground shadow-[var(--shadow-soft)]">
              <Sparkles className="size-4" />
            </span>
            <span className="font-[Fraunces] text-xl font-semibold tracking-tight text-primary">
              VeggieDoor
            </span>
          </Link>
          <nav className="hidden md:flex gap-6 text-sm font-medium text-muted-foreground">
            <Link to="/" className="hover:text-foreground transition-colors">Market</Link>
            <Link to="/category/$slug" params={{ slug: "seasonal" }} className="hover:text-foreground transition-colors">Seasonal</Link>
            <Link to="/category/$slug" params={{ slug: "organic" }} className="hover:text-foreground transition-colors">Organic</Link>
            <Link to="/category/$slug" params={{ slug: "fruits" }} className="hover:text-foreground transition-colors">Fruits</Link>
          </nav>
        </div>
        <div className="hidden lg:flex flex-1 max-w-md">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search heirloom tomatoes, kale…"
              className="w-full rounded-full border border-border/60 bg-muted/60 py-2 pl-10 pr-4 text-sm outline-none transition-all focus:border-primary/40 focus:bg-card focus:ring-2 focus:ring-primary/15"
            />
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button className="hidden sm:inline-flex text-sm font-medium px-4 py-2 text-muted-foreground hover:text-foreground transition-colors">
            Sign in
          </button>
          <button className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] transition-transform hover:-translate-y-0.5">
            <ShoppingBasket className="size-4" />
            <span>Basket · 0</span>
          </button>
        </div>
      </div>
    </header>
  );
}