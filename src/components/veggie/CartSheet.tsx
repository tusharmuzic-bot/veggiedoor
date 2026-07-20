import { X, Trash2, Plus, Minus, ShoppingBasket, ArrowRight, Truck } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useEffect, useMemo } from "react";
import { useCart } from "@/lib/store";
import { useHydrated } from "@/hooks/use-hydrated";
import { getProduct, priceFor, formatWeight, formatINR, FREE_DELIVERY_THRESHOLD, DELIVERY_FEE } from "@/lib/veggie-data";

export function CartSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const items = useCart((s) => s.items);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const hydrated = useHydrated();
  // Memoized so unrelated re-renders (open/close toggles) don't re-scan the cart.
  const subtotal = useMemo(
    () =>
      items.reduce((s, i) => {
        const p = getProduct(i.slug);
        return p ? s + priceFor(p, i.weightGrams) * i.qty : s;
      }, 0),
    [items],
  );
  const delivery = subtotal > 0 ? (subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE) : 0;
  const total = subtotal + delivery;
  // Avoid the "empty basket" flash before zustand-persist rehydrates on the client.
  const showEmpty = hydrated && items.length === 0;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onOpenChange(false);
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60]">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-fade-in" onClick={() => onOpenChange(false)} />
      <aside
        role="dialog"
        aria-label="Your basket"
        className="absolute right-0 top-0 h-full w-full max-w-md bg-background shadow-2xl flex flex-col animate-slide-in-right"
      >
        <header className="flex items-center justify-between border-b border-border/60 p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-2xl bg-primary/10 text-primary">
              <ShoppingBasket className="size-5" />
            </span>
            <div>
              <h2 className="font-serif text-2xl font-normal text-foreground leading-none tracking-tight">Your basket</h2>
              <p className="text-xs text-muted-foreground mt-1">{items.length} {items.length === 1 ? "item" : "items"}</p>
            </div>
          </div>
          <button onClick={() => onOpenChange(false)} className="grid size-9 place-items-center rounded-full hover:bg-muted" aria-label="Close">
            <X className="size-4" />
          </button>
        </header>

        {showEmpty ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <span className="grid size-20 place-items-center rounded-full bg-muted text-muted-foreground">
              <ShoppingBasket className="size-8" />
            </span>
            <p className="font-serif text-2xl text-foreground">Your basket is empty</p>
            <p className="text-sm text-muted-foreground max-w-xs">Pick your first bunch of greens and we'll have it at your door in hours.</p>
            <Link
              to="/category/$slug"
              params={{ slug: "seasonal" }}
              onClick={() => onOpenChange(false)}
              className="mt-2 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              Start shopping <ArrowRight className="size-4" />
            </Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 overflow-auto divide-y divide-border/60">
              {items.map((i) => {
                const p = getProduct(i.slug);
                if (!p) return null;
                return (
                  <li key={`${i.slug}-${i.weightGrams}`} className="flex gap-4 p-5">
                    <img src={p.image} alt="" className="size-20 rounded-2xl object-cover" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">{p.name}</p>
                          <p className="text-xs text-muted-foreground">{formatWeight(i.weightGrams)}</p>
                        </div>
                        <button onClick={() => remove(i.slug, i.weightGrams)} className="text-muted-foreground hover:text-destructive" aria-label="Remove">
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center gap-1 rounded-full border border-border bg-card p-1">
                          <button onClick={() => setQty(i.slug, i.weightGrams, i.qty - 1)} className="grid size-7 place-items-center rounded-full hover:bg-muted" aria-label="Decrease">
                            <Minus className="size-3" />
                          </button>
                          <span className="w-6 text-center text-sm font-semibold">{i.qty}</span>
                          <button onClick={() => setQty(i.slug, i.weightGrams, i.qty + 1)} className="grid size-7 place-items-center rounded-full hover:bg-muted" aria-label="Increase">
                            <Plus className="size-3" />
                          </button>
                        </div>
                        <span className="font-serif text-lg text-primary tracking-tight">
                          {formatINR(priceFor(p, i.weightGrams) * i.qty)}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <footer className="border-t border-border/60 p-5 space-y-4">
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>{formatINR(subtotal)}</span></div>
                <div className="flex justify-between text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><Truck className="size-3.5" /> Delivery</span>
                  <span>{delivery === 0 ? "Free" : formatINR(delivery)}</span>
                </div>
                {delivery > 0 && (
                  <p className="text-xs text-primary">Add {formatINR(FREE_DELIVERY_THRESHOLD - subtotal)} more for free delivery</p>
                )}
                <div className="flex justify-between border-t border-border/60 pt-3 text-base font-semibold text-foreground">
                  <span>Total</span><span className="font-serif text-2xl text-primary">{formatINR(total)}</span>
                </div>
              </div>
              <Link
                to="/checkout"
                onClick={() => onOpenChange(false)}
                className="flex items-center justify-center gap-2 w-full rounded-full bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] hover:-translate-y-0.5 transition-transform"
              >
                Checkout <ArrowRight className="size-4" />
              </Link>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}