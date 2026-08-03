import { Link, useRouterState } from "@tanstack/react-router";
import {
  Home,
  Search,
  Heart,
  ShoppingBasket,
  User,
  Store,
  Package,
  LayoutGrid,
  type LucideIcon,
} from "lucide-react";
import { useCart, useWishlist } from "@/lib/store";
import { useEffect, useState } from "react";
import { useNavMenu } from "@/lib/use-site-bundle";

const ICON_MAP: Record<string, LucideIcon> = {
  Home,
  Search,
  Heart,
  ShoppingBasket,
  User,
  Store,
  Package,
  LayoutGrid,
};

export function MobileBottomNav() {
  const { pathname } = useRouterState({ select: (s) => s.location });
  const cartCount = useCart((s) => s.items.reduce((n, i) => n + i.qty, 0));
  const wishCount = useWishlist((s) => s.slugs.length);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const menu = useNavMenu("mobile");
  const items = menu.map((m) => ({
    href: m.href,
    icon: ICON_MAP[m.icon ?? ""] ?? Home,
    label: m.label,
    badge:
      m.href === "/cart"
        ? mounted
          ? cartCount
          : 0
        : m.href === "/wishlist"
          ? mounted
            ? wishCount
            : 0
          : undefined,
  }));

  return (
    <nav
      aria-label="Mobile navigation"
      data-storefront-chrome="mobile-nav"
      className="glass-strong fixed inset-x-3 bottom-3 z-40 flex items-center justify-around rounded-3xl px-2 py-2 shadow-[0_16px_40px_-16px_rgba(0,0,0,0.25)] md:hidden"
      style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 0.5rem)" }}
    >
      {items.map((it) => {
        const active = pathname === it.href || (it.href !== "/" && pathname.startsWith(it.href));
        return (
          <Link
            key={it.href}
            to={it.href}
            className={`relative flex min-w-14 flex-col items-center gap-1 rounded-2xl px-3 py-2 text-[10px] font-semibold transition-colors ${
              active ? "text-primary" : "text-muted-foreground"
            }`}
          >
            <it.icon className="size-5" strokeWidth={active ? 2.4 : 1.8} />
            <span>{it.label}</span>
            {it.badge ? (
              <span className="absolute right-1 top-0 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">
                {it.badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
