import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Search, Heart, ShoppingBasket, User } from "lucide-react";
import { useCart, useWishlist } from "@/lib/store";
import { useEffect, useState } from "react";

export function MobileBottomNav() {
  const { pathname } = useRouterState({ select: (s) => s.location });
  const cartCount = useCart((s) => s.items.reduce((n, i) => n + i.qty, 0));
  const wishCount = useWishlist((s) => s.slugs.length);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const items: Array<{ href: string; icon: typeof Home; label: string; badge?: number }> = [
    { href: "/", icon: Home, label: "Home" },
    { href: "/category/seasonal", icon: Search, label: "Shop" },
    { href: "/wishlist", icon: Heart, label: "Saved", badge: mounted ? wishCount : 0 },
    { href: "/cart", icon: ShoppingBasket, label: "Cart", badge: mounted ? cartCount : 0 },
    { href: "/auth", icon: User, label: "Account" },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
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