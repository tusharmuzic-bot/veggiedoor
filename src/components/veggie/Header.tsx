import { Link, useNavigate } from "@tanstack/react-router";
import {
  ShoppingBasket,
  Heart,
  User,
  Search,
  LogOut,
  LayoutDashboard,
  Package,
} from "lucide-react";
import {
  Suspense,
  lazy,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Sparkle, Plus, FileArrowDown } from "@phosphor-icons/react";
import {
  searchProductsRanked,
  getProduct,
  BESTSELLERS,
  formatINR,
  basePriceINR,
} from "@/lib/veggie-data";
import { CATEGORIES, PRODUCTS } from "@/lib/veggie-data";
import { type SearchResult, type RecentQuery } from "./SearchModal";
import { ThemeToggle } from "./ThemeToggle";
import { Logo } from "./Logo";
import { ProfileMenu } from "./ProfileMenu";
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
    <nav
      aria-label="Primary"
      className="hidden md:flex gap-7 text-sm font-medium text-muted-foreground items-center"
    >
      {items.map((it) => {
        if (it.href === "/shop" || it.label.toLowerCase() === "shop") {
          return <MegaMenu key={it.id} />;
        }
        return it.href.startsWith("http") ? (
          <a
            key={it.id}
            href={it.href}
            target={it.open_in_new_tab ? "_blank" : undefined}
            rel={it.open_in_new_tab ? "noreferrer" : undefined}
            className="hover:text-foreground transition-colors"
          >
            {it.label}
          </a>
        ) : (
          <Link
            key={it.id}
            to={it.href}
            className="hover:text-foreground transition-colors focus-visible:text-foreground"
          >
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
  const [scrolled, setScrolled] = useState(false);
  const scrollRef = useRef<number>(0);
  const [query, setQuery] = useState("");
  // `useDeferredValue` lets React keep the input responsive while the
  // ranked-search recomputes on a lower-priority render.
  const deferredQuery = useDeferredValue(query);
  const [recent, setRecent] = useState<RecentQuery[]>([]);
  const [mounted, setMounted] = useState(false);
  const cartCount = useCart((s) => s.items.reduce((n, i) => n + i.qty, 0));
  const [prevCount, setPrevCount] = useState(cartCount);
  const [isAnimatingCount, setIsAnimatingCount] = useState(false);

  useEffect(() => {
    if (mounted && cartCount > prevCount) {
      setIsAnimatingCount(true);
      const timer = setTimeout(() => setIsAnimatingCount(false), 600);
      setPrevCount(cartCount);
      return () => clearTimeout(timer);
    }
    setPrevCount(cartCount);
  }, [cartCount, mounted]);

  useEffect(() => {
    let ticking = false;
    const updateScroll = () => {
      const currentScroll = window.scrollY;
      setScrolled(currentScroll > 20);
      scrollRef.current = currentScroll;
      ticking = false;
    };

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(updateScroll);
        ticking = true;
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const { reduce } = useMotionPrefs();

  // Focus trap for mobile menu
  useEffect(() => {
    if (!menuOpen || typeof document === "undefined") return;
    const container = menuRef.current;
    if (!container) return;

    const focusableElements = container.querySelectorAll(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    const firstElement = focusableElements[0] as HTMLElement;
    const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
      if (e.key !== "Tab") return;

      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          e.preventDefault();
          lastElement.focus();
        }
      } else {
        if (document.activeElement === lastElement) {
          e.preventDefault();
          firstElement.focus();
        }
      }
    };

    const previousFocused = document.activeElement as HTMLElement;
    firstElement?.focus();

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previousFocused?.focus();
    };
  }, [menuOpen]);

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
    <header
      ref={menuRef}
      data-storefront-chrome="header"
      className={`sticky top-0 z-50 border-b transition-all ${
        reduce ? "duration-150" : "duration-300"
      } ${
        scrolled
          ? "border-border/60 bg-background/80 backdrop-blur-xl shadow-sm py-0"
          : "border-transparent bg-transparent py-2"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 transition-[height] duration-300">
        <div className="flex items-center gap-4 md:gap-8 min-w-0">
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="md:hidden grid size-10 place-items-center rounded-full hover:bg-muted transition-colors"
            aria-label="Toggle menu"
          >
            <div className="relative size-5">
              <span
                className={`absolute left-0 top-1/2 block h-0.5 w-full bg-foreground transition-all duration-300 ${
                  menuOpen ? "rotate-45" : "-translate-y-1.5"
                }`}
              />
              <span
                className={`absolute left-0 top-1/2 block h-0.5 w-full bg-foreground transition-opacity duration-300 ${
                  menuOpen ? "opacity-0" : "opacity-100"
                }`}
              />
              <span
                className={`absolute left-0 top-1/2 block h-0.5 w-full bg-foreground transition-all duration-300 ${
                  menuOpen ? "-rotate-45" : "translate-y-1.5"
                }`}
              />
            </div>
          </button>
          <Logo />
          <HeaderPrimaryNav />
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            onClick={() => handleSearchOpenChange(true)}
            aria-label="Open command search"
            className="hidden md:inline-flex size-10 items-center justify-center rounded-full border border-border/60 bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors md:w-auto md:h-auto md:px-3 md:py-2 md:gap-2 md:rounded-full md:text-xs"
          >
            <Search className="size-4 md:size-3.5" />
            <span className="hidden md:inline">Quick search</span>
            <kbd className="hidden md:inline-flex ml-1 rounded-md border border-border/60 bg-background/70 px-1.5 py-0.5 text-[10px]">
              ⌘K
            </kbd>
          </button>

          <ThemeToggle />
          {user && <NotificationBell />}
          <Link
            to="/wishlist"
            aria-label="Wishlist"
            className="hidden sm:grid size-11 place-items-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <Heart className="size-4" />
          </Link>
          {user ? (
            <ProfileMenu user={user} />
          ) : (
            <Link
              to="/auth"
              search={{ redirect: undefined }}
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
            className={`relative inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] transition-all ${
              reduce ? "duration-150" : "duration-300"
            } hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 active:scale-95 will-change-transform group`}
          >
            <ShoppingBasket className="size-4 transition-transform group-hover:rotate-[-8deg] group-active:scale-90" />
            <span className="hidden sm:inline">Basket</span>
            <span
              className={`grid min-w-6 place-items-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums transition-all duration-300 group-hover:bg-primary-foreground/30 ${
                isAnimatingCount
                  ? "bg-amber-400 text-amber-950 scale-125 shadow-[0_0_12px_rgba(251,191,36,0.5)]"
                  : "bg-primary-foreground/20 text-primary-foreground"
              }`}
            >
              {mounted ? cartCount : 0}
            </span>
          </Link>
        </div>
      </div>

      {/* Mobile Menu Slide-down (Optional: can be triggered by a hamburger button if added) */}
      <div
        className={`md:hidden overflow-hidden transition-all ${
          reduce ? "duration-150" : "duration-300"
        } ease-in-out border-t border-border/10 bg-background/95 backdrop-blur-lg ${
          menuOpen ? "max-h-64 py-4" : "max-h-0"
        }`}
      >
        <nav className="flex flex-col gap-4 px-6 text-sm font-medium">
          <Link
            to="/shop"
            search={{ q: undefined, category: undefined, mode: "instant" }}
            className="hover:text-primary transition-colors py-2"
          >
            Shop All
          </Link>
          <Link
            to="/wishlist"
            className="hover:text-primary transition-colors py-2"
          >
            Wishlist
          </Link>
          <Link
            to={user ? "/account" : "/auth"}
            search={user ? undefined : { redirect: "/" }}
            className="hover:text-primary transition-colors py-2"
          >
            {user ? "My Account" : "Sign In"}
          </Link>
        </nav>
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
              {
                name: "Seasonal harvest guide",
                ext: ".pdf",
                icon: <FileArrowDown className="h-[15px] w-[15px]" />,
                verified: true,
              },
            ]}
          />
        </Suspense>
      )}
    </header>
  );
}
