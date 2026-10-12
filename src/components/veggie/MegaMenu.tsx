import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Leaf, Apple, Sparkles, Sprout } from "lucide-react";
import { CATEGORIES, BESTSELLERS, formatINR, basePriceINR } from "@/lib/veggie-data";
import { Button } from "@/components/ui/button";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  seasonal: Sparkles,
  organic: Leaf,
  fruits: Apple,
  exotic: Sprout,
};

export function MegaMenu() {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  return (
    <div
      className="relative shrink-0"
      onMouseEnter={() => {
        window.clearTimeout(closeTimer.current);
        setOpen(true);
      }}
      onMouseLeave={() => {
        closeTimer.current = window.setTimeout(() => setOpen(false), 120);
      }}
    >
      <Button
        type="button"
        variant="ghost"
        onClick={() => setOpen((v) => !v)}
        className="h-auto gap-1 p-0 text-sm text-muted-foreground hover:bg-transparent hover:text-foreground"
        aria-expanded={open}
      >
        Shop <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </Button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="absolute left-0 top-full z-50 mt-3 w-[min(720px,calc(100vw-12rem))] overflow-hidden rounded-lg border border-border/60 bg-popover/95 shadow-[var(--shadow-card)] backdrop-blur-xl xl:left-1/2 xl:-translate-x-1/2"
          >
            <div className="grid grid-cols-[1.2fr_1fr]">
              <div className="border-r border-border/60 p-6">
                <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
                  Shop by category
                </p>
                <ul className="grid grid-cols-2 gap-1.5">
                  {CATEGORIES.map((c) => {
                    const Icon = ICONS[c.slug] ?? Leaf;
                    return (
                      <li key={c.slug}>
                        <Link
                          to="/category/$slug"
                          params={{ slug: c.slug }}
                          className="group flex items-center gap-3 rounded-2xl px-3 py-2.5 hover:bg-muted transition-colors"
                        >
                          <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                            <Icon className="size-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-foreground">{c.name}</p>
                            <p className="truncate text-xs text-muted-foreground">Farm fresh</p>
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
              <div className="bg-muted/30 p-6">
                <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
                  Bestsellers
                </p>
                <ul className="space-y-2">
                  {BESTSELLERS.slice(0, 4).map((p) => (
                    <li key={p.slug}>
                      <Link
                        to="/product/$slug"
                        params={{ slug: p.slug }}
                        className="flex items-center gap-3 rounded-2xl p-2 hover:bg-background transition-colors"
                      >
                        <img
                          src={p.image}
                          alt=""
                          loading="lazy"
                          className="size-10 rounded-lg object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-foreground">{p.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatINR(basePriceINR(p))}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
