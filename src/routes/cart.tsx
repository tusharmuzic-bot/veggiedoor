import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShoppingBasket,
  ArrowRight,
  Trash2,
  Plus,
  Minus,
  Truck,
  Clock,
  Heart,
  BookmarkPlus,
  Sparkles,
  Tag as TagIcon,
  Info,
  PackageCheck,
  ChevronRight,
  RotateCcw,
  ShieldCheck,
  Gift,
} from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { ProductCard } from "@/components/veggie/ProductCard";
import { useCart, useWishlist, useSaved } from "@/lib/store";
import { useHydrated } from "@/hooks/use-hydrated";
import { useCoupon, COUPONS, computeTotals } from "@/lib/cart-extras";
import {
  getProduct,
  priceFor,
  formatWeight,
  formatINR,
  FREE_DELIVERY_THRESHOLD,
  DELIVERY_FEE,
  PRODUCTS,
  BESTSELLERS,
  CATEGORIES,
  basePriceINR,
  type Product,
} from "@/lib/veggie-data";

export const Route = createFileRoute("/cart")({
  component: CartPage,
  head: () => ({
    meta: [
      { title: "Your Basket · VeggieDoor" },
      {
        name: "description",
        content: "Review your fresh picks, apply coupons, and continue to a premium checkout.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
});

function CartPage() {
  const items = useCart((s) => s.items);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const clear = useCart((s) => s.clear);
  const addToCart = useCart((s) => s.add);
  const save = useSaved((s) => s.save);
  const savedItems = useSaved((s) => s.items);
  const restoreSaved = useSaved((s) => s.restore);
  const removeSaved = useSaved((s) => s.remove);
  const toggleWish = useWishlist((s) => s.toggle);
  const wishHas = useWishlist((s) => s.has);
  const hydrated = useHydrated();

  const [coupon, setCoupon] = useState("");
  const appliedCoupon = useCoupon((s) => s.code);
  const applyCoupon = useCoupon((s) => s.apply);
  const clearCoupon = useCoupon((s) => s.clear);

  const detailedItems = useMemo(
    () =>
      items
        .map((i) => ({ ...i, product: getProduct(i.slug) }))
        .filter((i): i is typeof i & { product: Product } => !!i.product),
    [items],
  );

  const subtotal = useMemo(
    () => detailedItems.reduce((s, i) => s + priceFor(i.product, i.weightGrams) * i.qty, 0),
    [detailedItems],
  );
  const mrp = useMemo(
    () =>
      detailedItems.reduce(
        (s, i) =>
          s + basePriceINR(i.product) * (i.weightGrams / i.product.defaultWeight) * i.qty * 1.15,
        0,
      ),
    [detailedItems],
  );
  const savings = Math.max(0, Math.round(mrp - subtotal));
  const totals = computeTotals(subtotal, appliedCoupon);
  const { delivery, platformFee, taxes, discount: couponDiscount, total } = totals;

  const rewardPoints = Math.floor(total / 100) * 5;

  const recommended = useMemo(() => {
    const inCart = new Set(detailedItems.map((i) => i.slug));
    const pool = [...BESTSELLERS, ...PRODUCTS].filter((p) => !inCart.has(p.slug));
    const seen = new Set<string>();
    return pool.filter((p) => (seen.has(p.slug) ? false : (seen.add(p.slug), true))).slice(0, 4);
  }, [detailedItems]);

  const cartCategories = useMemo(() => {
    const set = new Set(detailedItems.map((i) => i.product.category));
    return CATEGORIES.filter((c) => set.has(c.slug));
  }, [detailedItems]);

  function handleApplyCoupon() {
    const code = coupon.trim().toUpperCase();
    if (!code) return;
    if (applyCoupon(code)) {
      toast.success(`Applied ${code} — ${COUPONS[code].label}`);
    } else {
      toast.error("That code isn't valid right now.");
    }
  }

  function handleRemoveCoupon() {
    clearCoupon();
    setCoupon("");
  }

  function handleSaveForLater(slug: string, weightGrams: number, name: string) {
    save(slug, weightGrams);
    remove(slug, weightGrams);
    toast.success(`${name} moved to Saved for later`);
  }

  function handleRestore(slug: string, weightGrams: number) {
    const p = getProduct(slug);
    if (!p) return;
    addToCart(slug, weightGrams, 1);
    restoreSaved(slug, weightGrams);
    toast.success(`${p.name} back in your basket`);
  }

  const cartNutrition = useMemo(() => {
    let calories = 0,
      protein = 0,
      fiber = 0;
    detailedItems.forEach((i) => {
      const scale = (i.weightGrams / 100) * i.qty;
      i.product.nutrition.forEach((n) => {
        if (n.label === "Calories") calories += n.value * scale;
        if (n.label === "Protein") protein += n.value * scale;
        if (n.label === "Fiber") fiber += n.value * scale;
      });
    });
    return {
      calories: Math.round(calories),
      protein: Math.round(protein),
      fiber: Math.round(fiber),
    };
  }, [detailedItems]);

  const isEmpty = hydrated && detailedItems.length === 0;

  return (
    <div className="min-h-screen bg-[radial-gradient(1200px_600px_at_10%_-10%,color-mix(in_oklab,var(--primary)_10%,transparent),transparent),radial-gradient(1000px_500px_at_90%_10%,color-mix(in_oklab,var(--accent-warm)_10%,transparent),transparent)]">
      <Header />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 pt-24 pb-16 md:py-16">

        {/* Page header */}
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-primary">
              Your basket
            </p>
            <h1 className="mt-2 font-serif text-5xl md:text-6xl font-normal text-foreground tracking-[-0.02em] leading-[0.95]">
              {isEmpty ? "Your basket is waiting." : "Almost checkout ready."}
            </h1>
            {!isEmpty && hydrated && (
              <p className="mt-3 text-sm text-muted-foreground">
                {detailedItems.length} {detailedItems.length === 1 ? "item" : "items"} · Fresh from
                today's harvest
              </p>
            )}
          </div>
          {!isEmpty && hydrated && (
            <div className="rounded-2xl border border-border/60 bg-card/70 px-4 py-3 text-xs text-muted-foreground backdrop-blur">
              <p className="flex items-center gap-2">
                <PackageCheck className="size-4 text-primary" /> Freshness guaranteed · 100% refund
              </p>
            </div>
          )}
        </div>

        {!hydrated ? (
          <CartSkeleton />
        ) : isEmpty ? (
          <EmptyState recommended={recommended} />
        ) : (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
            {/* Left: items */}
            <div className="space-y-6 min-w-0">
              {/* Delivery progress */}
              <div className="glass-strong rounded-[26px] border border-border/50 p-5 shadow-[0_20px_50px_-30px_rgba(0,0,0,0.35)]">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm">
                    <Truck className="size-4 text-primary" />
                    {delivery === 0 ? (
                      <span className="font-semibold text-foreground">
                        You've unlocked free delivery 🎉
                      </span>
                    ) : (
                      <span className="text-muted-foreground">
                        Add{" "}
                        <span className="font-semibold text-foreground">
                          {formatINR(FREE_DELIVERY_THRESHOLD - subtotal)}
                        </span>{" "}
                        more for free delivery
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {Math.min(100, Math.round((subtotal / FREE_DELIVERY_THRESHOLD) * 100))}%
                  </span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-primary to-emerald-400"
                    initial={{ width: 0 }}
                    animate={{
                      width: `${Math.min(100, (subtotal / FREE_DELIVERY_THRESHOLD) * 100)}%`,
                    }}
                    transition={{ type: "spring", stiffness: 120, damping: 20 }}
                  />
                </div>
              </div>

              {/* Item list */}
              <ul className="space-y-4">
                <AnimatePresence initial={false}>
                  {detailedItems.map((i) => (
                    <motion.li
                      key={`${i.slug}-${i.weightGrams}`}
                      layout
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{
                        opacity: 0,
                        x: -20,
                        height: 0,
                        marginBottom: 0,
                        transition: { duration: 0.25 },
                      }}
                      transition={{ type: "spring", stiffness: 180, damping: 22 }}
                    >
                      <CartLine
                        item={i}
                        onQty={(qty) => setQty(i.slug, i.weightGrams, qty)}
                        onWeight={(w) => {
                          // Change weight = remove old + add new keyed line
                          if (w === i.weightGrams) return;
                          remove(i.slug, i.weightGrams);
                          addToCart(i.slug, w, i.qty);
                        }}
                        onRemove={() => {
                          remove(i.slug, i.weightGrams);
                          toast.success(`${i.product.name} removed`);
                        }}
                        onSaveForLater={() =>
                          handleSaveForLater(i.slug, i.weightGrams, i.product.name)
                        }
                        onWish={() => toggleWish(i.slug)}
                        wished={wishHas(i.slug)}
                      />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>

              <div className="flex items-center justify-between px-1">
                <Link
                  to="/"
                  className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="size-4" /> Continue shopping
                </Link>
                <button
                  onClick={() => {
                    clear();
                    toast("Basket cleared");
                  }}
                  className="text-xs text-muted-foreground hover:text-destructive"
                >
                  Clear basket
                </button>
              </div>

              {/* Saved for later */}
              {savedItems.length > 0 && (
                <section className="mt-4 rounded-[26px] border border-border/50 bg-card/70 p-6 backdrop-blur">
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif text-2xl text-foreground tracking-tight">
                      Saved for later
                    </h2>
                    <span className="text-xs text-muted-foreground">
                      {savedItems.length} item{savedItems.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {savedItems.map((s) => {
                      const p = getProduct(s.slug);
                      if (!p) return null;
                      return (
                        <li
                          key={`${s.slug}-${s.weightGrams}`}
                          className="flex gap-3 rounded-2xl border border-border/50 bg-background/70 p-3"
                        >
                          <img src={p.image} alt="" className="size-16 rounded-xl object-cover" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-foreground truncate">
                              {p.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {formatWeight(s.weightGrams)}
                            </p>
                            <div className="mt-2 flex gap-2">
                              <button
                                onClick={() => handleRestore(s.slug, s.weightGrams)}
                                className="text-xs font-semibold text-primary hover:underline"
                              >
                                Move to basket
                              </button>
                              <span className="text-xs text-muted-foreground/50">·</span>
                              <button
                                onClick={() => removeSaved(s.slug, s.weightGrams)}
                                className="text-xs text-muted-foreground hover:text-destructive"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              {/* AI Meal / Frequently bought together */}
              {recommended.length > 0 && (
                <section className="mt-4 rounded-[26px] border border-border/50 bg-card/70 p-6 backdrop-blur">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <div className="flex items-center gap-2">
                        <Sparkles className="size-4 text-primary" />
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
                          Frequently bought together
                        </p>
                      </div>
                      <h2 className="mt-1 font-serif text-2xl text-foreground tracking-tight">
                        Complete your kitchen
                      </h2>
                    </div>
                    {cartCategories.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {cartCategories.slice(0, 3).map((c) => (
                          <Link
                            key={c.slug}
                            to="/category/$slug"
                            params={{ slug: c.slug }}
                            className="rounded-full border border-border/60 bg-background/60 px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
                          >
                            More {c.name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {recommended.map((p, i) => (
                      <ProductCard key={p.slug} product={p} index={i} />
                    ))}
                  </div>
                </section>
              )}
            </div>

            {/* Right: sticky summary */}
            <aside className="lg:sticky lg:top-24 h-fit space-y-4">
              <div className="glass-strong rounded-[28px] border border-border/50 p-6 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.35)]">
                <h2 className="font-serif text-2xl text-foreground tracking-tight">
                  Order summary
                </h2>

                {/* Coupon */}
                <div className="mt-4">
                  {appliedCoupon ? (
                    <div className="flex items-center justify-between rounded-2xl border border-primary/30 bg-primary/5 px-3 py-2.5">
                      <div className="flex items-center gap-2 text-sm">
                        <TagIcon className="size-4 text-primary" />
                        <div>
                          <p className="font-semibold text-foreground">{appliedCoupon}</p>
                          <p className="text-xs text-muted-foreground">
                            {COUPONS[appliedCoupon].label}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={handleRemoveCoupon}
                        className="text-xs text-muted-foreground hover:text-destructive"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <TagIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                        <input
                          value={coupon}
                          onChange={(e) => setCoupon(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && handleApplyCoupon()}
                          placeholder="Coupon code"
                          className="w-full rounded-2xl border border-border bg-background pl-9 pr-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                        />
                      </div>
                      <button
                        onClick={handleApplyCoupon}
                        className="rounded-2xl bg-foreground px-4 py-2.5 text-xs font-semibold text-background hover:opacity-90"
                      >
                        Apply
                      </button>
                    </div>
                  )}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {Object.entries(COUPONS)
                      .slice(0, 3)
                      .map(([code, info]) => (
                        <button
                          key={code}
                          onClick={() => {
                            setCoupon(code);
                            applyCoupon(code);
                            toast.success(`Applied ${code}`);
                          }}
                          className="rounded-full border border-dashed border-primary/40 bg-primary/5 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/10"
                        >
                          {code} · {info.label}
                        </button>
                      ))}
                  </div>
                </div>

                {/* Totals */}
                <dl className="mt-5 space-y-2.5 text-sm">
                  <Row label="Subtotal" value={formatINR(subtotal)} />
                  <Row
                    label={
                      <span className="inline-flex items-center gap-1">
                        <Truck className="size-3.5" /> Delivery
                      </span>
                    }
                    value={
                      delivery === 0 ? (
                        <span className="text-primary font-semibold">Free</span>
                      ) : (
                        formatINR(delivery)
                      )
                    }
                  />
                  <Row label="Platform fee" value={formatINR(platformFee)} />
                  <Row label="Taxes (est.)" value={formatINR(taxes)} />
                  {couponDiscount > 0 && (
                    <Row
                      label={<span className="text-primary">Coupon {appliedCoupon}</span>}
                      value={<span className="text-primary">− {formatINR(couponDiscount)}</span>}
                    />
                  )}
                  {savings > 0 && (
                    <div className="rounded-xl bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                      <Gift className="size-3.5" /> You're saving{" "}
                      {formatINR(savings + couponDiscount)} on this order.
                    </div>
                  )}
                  <div className="flex items-baseline justify-between border-t border-border/60 pt-4">
                    <span className="text-base font-semibold text-foreground">Total</span>
                    <span className="font-serif text-3xl text-primary tracking-tight tabular-nums">
                      {formatINR(total)}
                    </span>
                  </div>
                </dl>

                {/* Delivery ETA & schedule */}
                <div className="mt-4 rounded-2xl border border-border/60 bg-background/60 p-3 text-xs">
                  <p className="flex items-center gap-2 text-foreground font-semibold">
                    <Clock className="size-4 text-primary" /> Delivery in ~30–45 min
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    Or schedule a slot at checkout — mornings, afternoons, evenings, nights.
                  </p>
                </div>

                <Link
                  to="/checkout"
                  className="mt-5 flex items-center justify-center gap-2 w-full rounded-full bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] hover:-translate-y-0.5 transition-transform"
                >
                  Continue to checkout <ArrowRight className="size-4" />
                </Link>

                <p className="mt-3 inline-flex items-center gap-2 text-xs text-muted-foreground">
                  <ShieldCheck className="size-3.5 text-primary" /> Secured by Razorpay · UPI,
                  cards, wallets, COD
                </p>
              </div>

              {/* Rewards & nutrition micro-cards */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-border/50 bg-card/70 p-4 backdrop-blur">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                    <Sparkles className="size-3.5" /> Reward points
                  </div>
                  <p className="mt-1 font-serif text-3xl text-foreground tabular-nums">
                    +{rewardPoints}
                  </p>
                  <p className="text-[11px] text-muted-foreground">Earned on this order</p>
                </div>
                <div className="rounded-2xl border border-border/50 bg-card/70 p-4 backdrop-blur">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                    <Info className="size-3.5" /> Basket nutrition
                  </div>
                  <p className="mt-1 font-serif text-2xl text-foreground tabular-nums">
                    {cartNutrition.calories} kcal
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    P {cartNutrition.protein}g · Fiber {cartNutrition.fiber}g
                  </p>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

function Row({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between text-muted-foreground">
      <span>{label}</span>
      <span className="tabular-nums text-foreground/90">{value}</span>
    </div>
  );
}

function CartLine({
  item,
  onQty,
  onWeight,
  onRemove,
  onSaveForLater,
  onWish,
  wished,
}: {
  item: { slug: string; weightGrams: number; qty: number; product: Product };
  onQty: (qty: number) => void;
  onWeight: (w: number) => void;
  onRemove: () => void;
  onSaveForLater: () => void;
  onWish: () => void;
  wished: boolean;
}) {
  const { product: p, weightGrams, qty } = item;
  const lineTotal = priceFor(p, weightGrams) * qty;

  return (
    <article className="group relative flex flex-col gap-4 rounded-[26px] border border-border/50 bg-card/80 p-5 shadow-[0_20px_50px_-30px_rgba(0,0,0,0.35)] backdrop-blur sm:flex-row">
      <Link
        to="/product/$slug"
        params={{ slug: p.slug }}
        className="shrink-0 self-center sm:self-start"
      >
        <div className="relative overflow-hidden rounded-2xl">
          <img
            src={p.image}
            alt={p.name}
            className="size-28 sm:size-32 object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </div>
      </Link>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-primary">
              {p.category}
            </p>
            <Link
              to="/product/$slug"
              params={{ slug: p.slug }}
              className="mt-0.5 block font-serif text-xl text-foreground tracking-tight hover:text-primary"
            >
              {p.name}
            </Link>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                <PackageCheck className="size-3" /> Fresh today
              </span>
              {p.organic && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                  Organic
                </span>
              )}
              <span className="text-[11px] text-muted-foreground">{p.origin.split(",")[0]}</span>
            </div>
          </div>
          <button
            onClick={onRemove}
            className="text-muted-foreground hover:text-destructive transition-colors"
            aria-label={`Remove ${p.name}`}
          >
            <Trash2 className="size-4" />
          </button>
        </div>

        {/* Weight selector */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {p.weights.map((w) => (
            <button
              key={w}
              onClick={() => onWeight(w)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold ring-1 transition-all ${
                w === weightGrams
                  ? "bg-primary text-primary-foreground ring-primary"
                  : "bg-background/60 text-muted-foreground ring-border/60 hover:text-foreground hover:ring-primary/40"
              }`}
            >
              {formatWeight(w)}
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 rounded-full border border-border bg-background p-1">
            <button
              onClick={() => onQty(qty - 1)}
              className="grid size-8 place-items-center rounded-full hover:bg-muted transition-colors"
              aria-label="Decrease"
            >
              <Minus className="size-3.5" />
            </button>
            <span className="w-8 text-center text-sm font-semibold tabular-nums">{qty}</span>
            <button
              onClick={() => onQty(qty + 1)}
              className="grid size-8 place-items-center rounded-full hover:bg-muted transition-colors"
              aria-label="Increase"
            >
              <Plus className="size-3.5" />
            </button>
          </div>
          <motion.span
            key={lineTotal}
            initial={{ scale: 0.9, opacity: 0.6 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 18 }}
            className="font-serif text-2xl text-foreground tracking-tight tabular-nums"
          >
            {formatINR(lineTotal)}
          </motion.span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border/50 pt-3 text-xs">
          <button
            onClick={onSaveForLater}
            className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
          >
            <BookmarkPlus className="size-3.5" /> Save for later
          </button>
          <button
            onClick={onWish}
            className={`inline-flex items-center gap-1.5 ${wished ? "text-rose-500" : "text-muted-foreground hover:text-rose-500"}`}
          >
            <Heart className={`size-3.5 ${wished ? "fill-current" : ""}`} />{" "}
            {wished ? "Wishlisted" : "Wishlist"}
          </button>
          <Link
            to="/product/$slug"
            params={{ slug: p.slug }}
            className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground ml-auto"
          >
            <Sparkles className="size-3.5 text-primary" /> AI nutrition{" "}
            <ChevronRight className="size-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function EmptyState({ recommended }: { recommended: Product[] }) {
  return (
    <div className="grid gap-10">
      <div className="relative overflow-hidden rounded-[32px] border border-border/50 bg-gradient-to-br from-primary/10 via-background to-accent-warm/10 p-10 md:p-16 text-center">
        <motion.div
          initial={{ y: 8, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="mx-auto grid size-24 place-items-center rounded-[28px] bg-primary/10 text-primary shadow-[inset_0_1px_0_0_rgba(255,255,255,0.6)]"
        >
          <ShoppingBasket className="size-12" strokeWidth={1.4} />
        </motion.div>
        <h2 className="mt-8 font-serif text-4xl md:text-5xl text-foreground tracking-[-0.02em]">
          Your basket is waiting.
        </h2>
        <p className="mt-3 text-muted-foreground">Fresh vegetables are just a few clicks away.</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)]"
          >
            Continue shopping <ArrowRight className="size-4" />
          </Link>
          <Link
            to="/category/$slug"
            params={{ slug: "seasonal" }}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-6 py-3 text-sm font-semibold text-foreground hover:bg-muted"
          >
            Browse categories
          </Link>
        </div>

        {/* Ambient orbs */}
        <div className="pointer-events-none absolute -left-10 top-10 size-48 rounded-full bg-primary/20 blur-3xl" />
        <div className="pointer-events-none absolute -right-10 bottom-0 size-56 rounded-full bg-accent-warm/20 blur-3xl" />
      </div>

      {recommended.length > 0 && (
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-serif text-2xl text-foreground tracking-tight">
              Recommended for you
            </h3>
            <Link to="/" className="text-xs text-muted-foreground hover:text-foreground">
              See all →
            </Link>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {recommended.map((p, i) => (
              <ProductCard key={p.slug} product={p} index={i} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function CartSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="space-y-4">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-40 rounded-[26px] border border-border/40 bg-muted/40 animate-pulse"
          />
        ))}
      </div>
      <div className="h-96 rounded-[28px] border border-border/40 bg-muted/40 animate-pulse" />
    </div>
  );
}
