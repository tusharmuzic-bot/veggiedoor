import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronRight, ShoppingBasket } from "lucide-react";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useCart } from "@/lib/store";
import { formatINR } from "@/lib/veggie-data";
import { useMotionPrefs } from "@/lib/motion-prefs";

export function MobileCartBar() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const items = useCart((state) => state.items);
  const subtotal = useCart((state) => state.subtotal());
  const [mounted, setMounted] = useState(false);
  const { reduce } = useMotionPrefs();
  useEffect(() => setMounted(true), []);

  const count = items.reduce((total, item) => total + item.qty, 0);
  const visible = mounted && count > 0 && pathname !== "/cart" && !pathname.startsWith("/checkout");

  useEffect(() => {
    document.documentElement.classList.toggle("has-mobile-cart-bar", visible);
    return () => document.documentElement.classList.remove("has-mobile-cart-bar");
  }, [visible]);

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: 18 }}
          transition={{ duration: reduce ? 0.12 : 0.22 }}
          className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+5.55rem)] z-40 mx-auto max-w-md md:hidden"
        >
          <Link
            to="/cart"
            className="grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-primary/25 bg-primary px-3 py-2 text-primary-foreground shadow-[var(--shadow-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            aria-label={`View basket, ${count} ${count === 1 ? "item" : "items"}, subtotal ${formatINR(subtotal)}`}
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-foreground/15">
              <ShoppingBasket className="size-4" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold">View basket</span>
              <span className="block text-[11px] text-primary-foreground/80">{count} {count === 1 ? "item" : "items"} · {formatINR(subtotal)} subtotal</span>
            </span>
            <ChevronRight className="size-5 shrink-0" aria-hidden />
          </Link>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}