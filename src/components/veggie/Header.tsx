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
  CATEGORIES,
  PRODUCTS,
} from "@/lib/veggie-data";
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
import { useMotionPrefs } from "@/lib/motion-prefs";
import { MobileDeliveryBar } from "./MobileDeliveryBar";
import { DeliveryLocationSheet } from "./DeliveryLocationSheet";
import { Button } from "@/components/ui/button";

function HeaderPrimaryNav() {
  const items = useNavMenu("header");
  return (
    <nav
      aria-label="Primary"
      className="flex min-w-0 items-center gap-5 text-sm font-medium text-muted-foreground [&>a]:shrink-0"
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

export interface RecentQuery {
  query: string;
  at?: number;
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
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const { reduce } = useMotionPrefs();

  // Focus trap for mobile menu
  useEffect(() => {
    if (!menuOpen || typeof document === "undefined") return;
    const container = mobileMenuRef.current;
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

  const results = useMemo(() => {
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

  const fallbackResults = useMemo(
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
          ? "border-border/60 bg-background/80 backdrop-blur-xl shadow-[var(--shadow-card)] py-0"
          : "border-border/30 bg-background/55 backdrop-blur-md shadow-[0_8px_28px_-22px_color-mix(in_oklab,var(--primary)_28%,transparent)] py-2"
      }`}
    >
      <div className="mx-auto grid h-14 max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-1 px-2 sm:h-16 sm:gap-3 sm:px-6 transition-[height] duration-300">
        <div className="flex min-w-0 items-center gap-1 sm:gap-3 xl:gap-5">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMenuOpen(!menuOpen)}
            className="md:hidden grid size-11 shrink-0 place-items-center rounded-full p-0 hover:bg-muted transition-colors"
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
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
          </Button>
          <Logo compact className="h-9 w-16 min-[360px]:w-20 min-[400px]:w-24 sm:h-11 sm:w-28 xl:w-32" />
          <div className="hidden min-w-0 max-w-40 lg:block xl:max-w-48"><DeliveryLocationSheet /></div>
          <div className="hidden min-w-0 xl:block"><HeaderPrimaryNav /></div>
        </div>
        <div className="flex shrink-0 items-center gap-0 sm:gap-1">
          <Button
            variant="ghost"
            onClick={() => handleSearchOpenChange(true)}
            aria-label="Open command search"
            className="hidden size-11 shrink-0 items-center justify-center rounded-full border border-border/60 bg-muted/50 p-0 text-muted-foreground hover:text-foreground hover:bg-muted md:inline-flex 2xl:w-auto 2xl:px-3 2xl:gap-2 2xl:text-xs"
          >
            <Search className="size-4 md:size-3.5" />
            <span className="hidden 2xl:inline">Quick search</span>
            <kbd className="hidden 2xl:inline-flex ml-1 rounded-md border border-border/60 bg-background/70 px-1.5 py-0.5 text-[10px]">
              ⌘K
            </kbd>
          </Button>

          <ThemeToggle />
          {user && <NotificationBell />}
          <Link
            to="/wishlist"
            aria-label="Wishlist"
            className="hidden lg:grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors focus-visible:ring-2 focus-visible:ring-primary/40"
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
                className="inline-flex size-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/40 sm:w-auto sm:gap-1.5 sm:border sm:border-border/60 sm:bg-card sm:px-3.5 sm:py-2 sm:text-xs sm:font-semibold sm:text-foreground"
            >
              <User className="size-3.5" />
                <span className="hidden sm:inline">{sessionLoading ? "…" : "Sign in"}</span>
            </Link>
          )}
          <Link
            to="/cart"
            data-cart-target
            aria-label={`Basket, ${mounted ? cartCount : 0} items`}
            className={`relative inline-flex size-11 items-center justify-center gap-1 rounded-full bg-primary p-2 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] transition-all sm:w-auto sm:px-4 ${
              reduce ? "duration-150" : "duration-300"
            } hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 active:scale-95 will-change-transform group`}
          >
            <ShoppingBasket className="size-4 transition-transform group-hover:rotate-[-8deg] group-active:scale-90" />
            <span className="hidden sm:inline">Basket</span>
            <span
              className={`absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full border-2 border-background bg-primary-foreground px-1 text-[10px] font-bold tabular-nums text-primary transition-all duration-300 sm:static sm:min-w-6 sm:border-0 sm:bg-primary-foreground/20 sm:px-1.5 sm:py-0.5 sm:text-[11px] sm:text-primary-foreground ${
                isAnimatingCount
                  ? "scale-125 shadow-[var(--shadow-soft)]"
                  : ""
              }`}
            >
              {mounted ? cartCount : 0}
            </span>
          </Link>
        </div>
      </div>

      <div className="mx-auto hidden max-w-7xl border-t border-border/40 px-6 py-2 md:block xl:hidden">
        <HeaderPrimaryNav />
      </div>

      <div className="mx-auto grid max-w-7xl gap-2 border-t border-border/40 px-3 py-2 md:hidden">
        <MobileDeliveryBar />
        <button
          type="button"
          onClick={() => handleSearchOpenChange(true)}
          className="grid min-h-11 w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-lg border border-border/70 bg-card/90 px-3 text-left shadow-[var(--shadow-card)]"
          aria-label="Search vegetables, fruits and groceries"
        >
          <Search className="size-4 shrink-0 text-primary" aria-hidden />
          <span className="truncate text-sm text-muted-foreground">Search vegetables, fruits, groceries…</span>
        </button>
      </div>

      <div
        ref={mobileMenuRef}
        className={`md:hidden overflow-hidden transition-all ${
          reduce ? "duration-150" : "duration-300"
        } ease-in-out border-t border-border/10 bg-background/95 backdrop-blur-lg ${
          menuOpen ? "max-h-64 py-4" : "max-h-0"
        }`}
      >
        <nav className="flex flex-col gap-4 px-6 text-sm font-medium">
          <Link
            to="/shop"
            onClick={() => setMenuOpen(false)}
            search={{ q: undefined, category: undefined, mode: "instant" }}
            className="hover:text-primary transition-colors py-2"
          >
            Shop All
          </Link>
          <Link
            to="/wishlist"
            onClick={() => setMenuOpen(false)}
            className="hover:text-primary transition-colors py-2"
          >
            Wishlist
          </Link>
          <Link
            to={user ? "/account" : "/auth"}
            onClick={() => setMenuOpen(false)}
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
            onSelectResult={(r: any) => {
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
              onClick: () => {
                handleSearchOpenChange(false);
                navigate({ to: "/shop", search: { q: undefined, category: c.slug, mode: "instant" } });
              }
            }))}
            files={[]}
          />
        </Suspense>
      )}
    </header>
  );
}
