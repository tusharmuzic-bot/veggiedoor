import { Link, useNavigate } from "@tanstack/react-router";
import { ShoppingBasket, Heart, User, Search, LogOut, LayoutDashboard, Package } from "lucide-react";
import { Suspense, lazy, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Sparkle, Plus, FileArrowDown } from "@phosphor-icons/react";
import { searchProductsRanked, getProduct, BESTSELLERS, formatINR, basePriceINR } from "@/lib/veggie-data";
import { CATEGORIES, PRODUCTS } from "@/lib/veggie-data";
import { type SearchResult, type RecentQuery } from "./SearchModal";
import { ThemeToggle } from "./ThemeToggle";
import { Logo } from "./Logo";
import { FlyToCart } from "./FlyToCart";
import { MegaMenu } from "./MegaMenu";
import { NotificationBell } from "./NotificationBell";
import { useNavMenu } from "@/lib/use-site-bundle";
import { useCart } from "@/lib/store";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

function HeaderPrimaryNav() {
  const items = useNavMenu("header");
  return (
    <nav aria-label="Primary" className="hidden md:flex gap-7 text-sm font-medium text-muted-foreground items-center">
      {items.map((it) => {
        if (it.href === "/shop" || it.label.toLowerCase() === "shop") {
          return <MegaMenu key={it.id} />;
        }
        return it.href.startsWith("http") ? (
          <a key={it.id} href={it.href} target={it.open_in_new_tab ? "_blank" : undefined} rel={it.open_in_new_tab ? "noreferrer" : undefined} className="hover:text-foreground transition-colors">
            {it.label}
          </a>
        ) : (
          <Link key={it.id} to={it.href} className="hover:text-foreground transition-colors focus-visible:text-foreground">
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}

// Code-split heavy overlays: they only render after user interaction
// (opening the search palette), so keep them out of the initial header
// bundle to shrink first-load JS.
const SearchModal = lazy(() => import("./SearchModal").then((m) => ({ default: m.SearchModal })));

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
  const queryClient = useQueryClient();
  const { user, loading: sessionLoading } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMounted, setModalMounted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [query, setQuery] = useState("");
  // `useDeferredValue` lets React keep the input responsive while the
  // ranked-search recomputes on a lower-priority render.
  const deferredQuery = useDeferredValue(query);
  const [recent, setRecent] = useState<RecentQuery[]>([]);
  const [mounted, setMounted] = useState(false);
  const cartCount = useCart((s) => s.items.reduce((n, i) => n + i.qty, 0));

  useEffect(() => {
    setRecent(loadRecent());
    setMounted(true);
  }, []);

  useEffect(() => {
    if (modalOpen) setModalMounted(true);
  }, [modalOpen]);

  const handleSearchOpenChange = useCallback((nextOpen: boolean) => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (nextOpen) {
      setModalMounted(true);
      setModalOpen(true);
      return;
    }
    setModalOpen(false);
    closeTimerRef.current = window.setTimeout(() => {
      setModalMounted(false);
      closeTimerRef.current = null;
    }, 320);
  }, []);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    function onGlobalSearchShortcut(e: KeyboardEvent) {
      const isSearchKey = e.key.toLowerCase() === "k" || e.code === "KeyK";
      if (e.defaultPrevented || !isSearchKey || (!e.metaKey && !e.ctrlKey)) return;
      e.preventDefault();
      handleSearchOpenChange(true);
    }

    window.addEventListener("keydown", onGlobalSearchShortcut, { capture: true });
    return () => window.removeEventListener("keydown", onGlobalSearchShortcut, { capture: true });
  }, [handleSearchOpenChange]);

  // Close account menu on outside click / Escape.
  useEffect(() => {
    if (!menuOpen) return;
    function onClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    window.addEventListener("mousedown", onClick);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  async function handleSignOut() {
    setMenuOpen(false);
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    toast.success("Signed out");
    navigate({ to: "/", replace: true });
  }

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
    const list = deferredQuery.trim()
      ? searchProductsRanked(deferredQuery).map((h) => h.product)
      : PRODUCTS.slice(0, 6);
    return list.map((p) => ({
      name: p.name,
      meta: `${formatINR(basePriceINR(p))} · ${p.tagline}`,
      avatar: p.image,
      href: `/product/${p.slug}`,
      category: p.category,
    }));
  }, [deferredQuery]);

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
          <Logo />
          <HeaderPrimaryNav />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => handleSearchOpenChange(true)}
            aria-label="Open command search"
            className="hidden md:inline-flex items-center gap-2 rounded-full border border-border/60 bg-muted/50 px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <Search className="size-3.5" />
            <span>Quick search</span>
            <kbd className="ml-1 rounded-md border border-border/60 bg-background/70 px-1.5 py-0.5 text-[10px]">⌘K</kbd>
          </button>
          <ThemeToggle />
          {user && <NotificationBell />}
          <Link to="/wishlist" aria-label="Wishlist" className="hidden sm:grid size-11 place-items-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors focus-visible:ring-2 focus-visible:ring-primary/40">
            <Heart className="size-4" />
          </Link>
          {user ? (
            <div ref={menuRef} className="relative hidden sm:block">
              <button
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Account menu"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                className="grid size-11 place-items-center rounded-full bg-primary/10 text-primary hover:bg-primary/15 transition-colors focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <span className="text-sm font-bold uppercase">
                  {(user.user_metadata?.display_name ?? user.email ?? "V").toString().charAt(0)}
                </span>
              </button>
              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border border-border/60 bg-popover shadow-xl"
                >
                  <div className="border-b border-border/60 px-4 py-3">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {user.user_metadata?.display_name ?? "Your account"}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                  </div>
                  <div className="py-1 text-sm">
                    <Link to="/account" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                      <LayoutDashboard className="size-4" /> Dashboard
                    </Link>
                    <Link to="/account/addresses" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                      <User className="size-4" /> Addresses
                    </Link>
                    <Link to="/track" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                      <Package className="size-4" /> Orders
                    </Link>
                    <Link to="/wishlist" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                      <Heart className="size-4" /> Wishlist
                    </Link>
                    <button
                      onClick={handleSignOut}
                      className="flex w-full items-center gap-2 border-t border-border/60 px-4 py-2.5 text-left text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <LogOut className="size-4" /> Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/auth"
              aria-label="Sign in"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted transition-colors focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <User className="size-3.5" />
              {sessionLoading ? "…" : "Sign in"}
            </Link>
          )}
          <Link
            to="/cart"
            data-cart-target
            aria-label={`Basket, ${mounted ? cartCount : 0} items`}
            className="relative inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 will-change-transform"
          >
            <ShoppingBasket className="size-4" />
            <span className="hidden sm:inline">Basket</span>
            <span className="grid min-w-6 place-items-center rounded-full bg-primary-foreground/20 px-1.5 py-0.5 text-[11px] font-bold tabular-nums">
              {mounted ? cartCount : 0}
            </span>
          </Link>
        </div>
      </div>
      <FlyToCart />
      {modalMounted && (
        <Suspense fallback={null}>
          <SearchModal
        modal
        open={modalOpen}
        onOpenChange={handleSearchOpenChange}
        isLoading={query.trim() !== deferredQuery.trim()}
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
            handleSearchOpenChange(false);
          }
        }}
        onSelectResult={(r) => {
          const slug = r.href?.replace(/^\/product\//, "");
          const product = slug ? getProduct(slug) : undefined;
          if (product) {
            pushRecent(product.name);
            handleSearchOpenChange(false);
            navigate({ to: "/product/$slug", params: { slug: product.slug } });
          }
        }}
        tags={[]}
        quickActions={CATEGORIES.slice(0, 3).map((c) => ({
          label: `Browse ${c.name}`,
          icon: <Plus className="h-[15px] w-[15px]" />,
          shortcut: c.slug[0]?.toUpperCase(),
          onClick: () => {
            handleSearchOpenChange(false);
            navigate({ to: "/category/$slug", params: { slug: c.slug } });
          },
        }))}
        files={[
          { name: "Seasonal harvest guide", ext: ".pdf", icon: <FileArrowDown className="h-[15px] w-[15px]" />, verified: true },
        ]}
          />
        </Suspense>
      )}
    </header>
  );
}