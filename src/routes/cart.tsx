import { createFileRoute, Link } from "@tanstack/react-router";
import { ShoppingBasket, ArrowRight, Trash2, Plus, Minus, Truck, Clock } from "lucide-react";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { useCart } from "@/lib/store";
import { getProduct, priceFor, formatWeight, formatINR, FREE_DELIVERY_THRESHOLD, DELIVERY_FEE } from "@/lib/veggie-data";

export const Route = createFileRoute("/cart")({
  component: CartPage,
  head: () => ({ meta: [{ title: "Your Basket · VeggieDoor" }, { name: "robots", content: "noindex" }] }),
});

function CartPage() {
  const items = useCart((s) => s.items);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const clear = useCart((s) => s.clear);

  const subtotal = items.reduce((s, i) => {
    const p = getProduct(i.slug);
    return p ? s + priceFor(p, i.weightGrams) * i.qty : s;
  }, 0);
  const delivery = subtotal > 0 ? (subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE) : 0;
  const total = subtotal + delivery;

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-12 md:py-16">
        <div className="mb-10">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Review</p>
          <h1 className="mt-2 font-serif text-5xl md:text-6xl font-normal text-foreground tracking-[-0.02em] leading-[0.95]">Your basket</h1>
        </div>

        {items.length === 0 ? (
          <div className="rounded-3xl border border-border/60 bg-card p-12 text-center">
            <span className="mx-auto grid size-20 place-items-center rounded-full bg-muted text-muted-foreground">
              <ShoppingBasket className="size-8" />
            </span>
            <h2 className="mt-6 font-serif text-3xl text-foreground">Nothing here yet</h2>
            <p className="mt-2 text-sm text-muted-foreground">Fill it with something fresh from today's harvest.</p>
            <Link
              to="/category/$slug"
              params={{ slug: "seasonal" }}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground"
            >
              Browse produce <ArrowRight className="size-4" />
            </Link>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
            <div className="rounded-3xl border border-border/60 bg-card divide-y divide-border/60">
              {items.map((i) => {
                const p = getProduct(i.slug);
                if (!p) return null;
                return (
                  <div key={`${i.slug}-${i.weightGrams}`} className="flex gap-4 p-5">
                    <Link to="/product/$slug" params={{ slug: p.slug }} className="shrink-0">
                      <img src={p.image} alt="" className="size-24 rounded-2xl object-cover" />
                    </Link>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link to="/product/$slug" params={{ slug: p.slug }} className="font-semibold text-foreground truncate hover:text-primary">
                            {p.name}
                          </Link>
                          <p className="text-xs text-muted-foreground">{formatWeight(i.weightGrams)} · {p.origin.split(",")[0]}</p>
                        </div>
                        <button onClick={() => remove(i.slug, i.weightGrams)} className="text-muted-foreground hover:text-destructive" aria-label="Remove item">
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                      <div className="mt-4 flex items-center justify-between">
                        <div className="inline-flex items-center gap-1 rounded-full border border-border bg-background p-1">
                          <button onClick={() => setQty(i.slug, i.weightGrams, i.qty - 1)} className="grid size-8 place-items-center rounded-full hover:bg-muted" aria-label="Decrease">
                            <Minus className="size-3.5" />
                          </button>
                          <span className="w-8 text-center text-sm font-semibold">{i.qty}</span>
                          <button onClick={() => setQty(i.slug, i.weightGrams, i.qty + 1)} className="grid size-8 place-items-center rounded-full hover:bg-muted" aria-label="Increase">
                            <Plus className="size-3.5" />
                          </button>
                        </div>
                        <span className="font-serif text-2xl text-primary tracking-tight">{formatINR(priceFor(p, i.weightGrams) * i.qty)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
              <div className="p-4 flex justify-end">
                <button onClick={clear} className="text-xs text-muted-foreground hover:text-destructive">Clear basket</button>
              </div>
            </div>

            <aside className="rounded-3xl border border-border/60 bg-card p-6 h-fit lg:sticky lg:top-24 space-y-4">
              <h2 className="font-serif text-2xl text-foreground">Order summary</h2>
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
                  <span>Total</span><span className="font-serif text-3xl text-primary">{formatINR(total)}</span>
                </div>
              </div>
              <Link
                to="/checkout"
                className="flex items-center justify-center gap-2 w-full rounded-full bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] hover:-translate-y-0.5 transition-transform"
              >
                Continue to checkout <ArrowRight className="size-4" />
              </Link>
              <div className="rounded-2xl bg-muted/60 p-3 text-xs text-muted-foreground flex items-start gap-2">
                <Clock className="size-3.5 mt-0.5 shrink-0" />
                <span>Order in the next hour for delivery today. Scheduling opens at checkout.</span>
              </div>
            </aside>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}