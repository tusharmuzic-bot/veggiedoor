import { breadcrumbLd } from "@/lib/seo-head";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useRef, useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ShoppingBasket,
  Sparkles,
  Send,
  Loader2,
  Star,
  Info,
  Heart,
  ZoomIn,
} from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { ProductCard } from "@/components/veggie/ProductCard";
import type { Product } from "@/lib/veggie-data";
import {
  formatWeight,
  getProduct,
  priceForGrams,
  PRODUCTS,
  scaleNutrition,
  formatINR,
  basePriceINR,
} from "@/lib/veggie-data";
import { QuantitySelector } from "@/components/veggie/QuantitySelector";
import { nutritionChat } from "@/lib/ai-chat.functions";
import { useCart, useWishlist } from "@/lib/store";
import { useAuth } from "@/hooks/use-auth";
import { flyToCart } from "@/lib/fly-to-cart";

export const Route = createFileRoute("/product/$slug")({
  loader: ({ params }) => {
    const product = getProduct(params.slug);
    if (!product) throw notFound();
    const related = PRODUCTS.filter(
      (p) => p.category === product.category && p.slug !== product.slug,
    ).slice(0, 4);
    return { product, related };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.product.name} — VeggieDoor` },
          {
            name: "description",
            content:
              `${loaderData.product.name} — ${loaderData.product.tagline}. ${loaderData.product.description}`.slice(
                0,
                158,
              ),
          },
          { property: "og:title", content: `${loaderData.product.name} — VeggieDoor` },
          {
            property: "og:description",
            content: `${loaderData.product.tagline}. ${loaderData.product.description}`.slice(
              0,
              200,
            ),
          },
          {
            property: "og:url",
            content: `https://www.veggiedoor.com/product/${loaderData.product.slug}`,
          },
          { property: "og:type", content: "product" },
          {
            property: "og:image",
            content: `https://www.veggiedoor.com${loaderData.product.image}`,
          },
          { name: "twitter:card", content: "summary_large_image" },
          { name: "twitter:title", content: `${loaderData.product.name} — VeggieDoor` },
          {
            name: "twitter:description",
            content: `${loaderData.product.tagline}. ${loaderData.product.description}`.slice(
              0,
              200,
            ),
          },
          {
            name: "twitter:image",
            content: `https://www.veggiedoor.com${loaderData.product.image}`,
          },
        ]
      : [],
    links: loaderData
      ? [
          {
            rel: "canonical",
            href: `https://www.veggiedoor.com/product/${loaderData.product.slug}`,
          },
        ]
      : [],
    scripts: loaderData
      ? [
          breadcrumbLd([
            { name: "Home", path: "/" },
            { name: "Shop", path: "/shop" },
            { name: loaderData.product.name, path: `/product/${loaderData.product.slug}` },
          ]),
          {
            type: "application/ld+json",
            children: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Product",
              name: loaderData.product.name,
              description: loaderData.product.description,
              image: `https://www.veggiedoor.com${loaderData.product.image}`,
              category: loaderData.product.category,
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: loaderData.product.rating,
                reviewCount: loaderData.product.reviews,
              },
              offers: {
                "@type": "Offer",
                price: basePriceINR(loaderData.product),
                priceCurrency: "INR",
                availability: "https://schema.org/InStock",
                url: `https://www.veggiedoor.com/product/${loaderData.product.slug}`,
              },
            }),
          },
        ]
      : [],
  }),
  component: ProductPage,
  errorComponent: ({ error }) => (
    <div className="min-h-screen grid place-items-center p-6 text-center">
      <div>
        <h1 className="text-xl font-semibold">Couldn't load product</h1>
        <p className="text-sm text-muted-foreground mt-2">{String(error.message ?? error)}</p>
        <Link to="/" className="mt-4 inline-block text-primary underline">
          Back home
        </Link>
      </div>
    </div>
  ),
  notFoundComponent: () => (
    <div className="min-h-screen grid place-items-center p-6 text-center">
      <div>
        <h1 className="font-serif text-3xl">Product not found</h1>
        <Link to="/" className="mt-4 inline-block text-primary underline">
          Back to market
        </Link>
      </div>
    </div>
  ),
});

type Msg = { role: "user" | "assistant"; content: string };

const DAILY_TARGETS: Record<string, { target: number; unit: string; tone: string }> = {
  Calories: { target: 2000, unit: "kcal", tone: "bg-amber-500" },
  Protein: { target: 50, unit: "g", tone: "bg-rose-500" },
  Carbs: { target: 275, unit: "g", tone: "bg-sky-500" },
  Fiber: { target: 28, unit: "g", tone: "bg-emerald-500" },
  Fats: { target: 70, unit: "g", tone: "bg-orange-500" },
  Sugar: { target: 30, unit: "g", tone: "bg-pink-500" },
  "Vitamin A": { target: 900, unit: "µg", tone: "bg-yellow-500" },
  "Vitamin C": { target: 90, unit: "mg", tone: "bg-lime-500" },
  "Vitamin K": { target: 120, unit: "µg", tone: "bg-teal-500" },
  Iron: { target: 18, unit: "mg", tone: "bg-red-500" },
  Calcium: { target: 1000, unit: "mg", tone: "bg-slate-400" },
  Potassium: { target: 3500, unit: "mg", tone: "bg-violet-500" },
  Folate: { target: 400, unit: "µg", tone: "bg-indigo-500" },
  Magnesium: { target: 400, unit: "mg", tone: "bg-cyan-500" },
};

function ProductPage() {
  const { product, related } = Route.useLoaderData();
  const [grams, setGrams] = useState(product.defaultQtyG || product.defaultWeight);
  const [qty, setQty] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const scaled = useMemo(() => scaleNutrition(product.nutrition, grams), [product, grams]);
  const unitPrice = useMemo(() => priceForGrams(product, grams), [product, grams]);
  const context = useMemo(() => buildContext(product, grams), [product, grams]);
  const addToCart = useCart((s) => s.add);
  const toggleWish = useWishlist((s) => s.toggle);
  const wished = useWishlist((s) => s.has(product.slug));
  const addBtnRef = useRef<HTMLButtonElement | null>(null);

  const galleryZoom = [1, 1.35, 1.6, 1.15];
  const galleryPositions = ["object-center", "object-top", "object-bottom", "object-right"];

  const handleAdd = () => {
    flyToCart(addBtnRef.current, product.image);
    addToCart(product.slug, grams, qty);
    toast.success(`${qty} × ${product.name} (${formatWeight(grams)}) added to basket`);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main>
        <section className="mx-auto max-w-7xl px-4 sm:px-6 py-8">
          <Link
            to="/category/$slug"
            params={{ slug: product.category }}
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" /> Back to {product.category}
          </Link>

          <div className="mt-6 grid gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-7">
              <motion.div
                key={activeImage}
                initial={{ opacity: 0.6, scale: 0.99 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                className="relative aspect-[4/3] overflow-hidden rounded-[2rem] bg-muted ring-1 ring-border/70"
                style={{ boxShadow: "var(--shadow-card)" }}
              >
                <img
                  src={product.image}
                  alt={product.name}
                  className={`h-full w-full object-cover ${galleryPositions[activeImage]}`}
                  style={{
                    transform: `scale(${galleryZoom[activeImage]})`,
                    transition: "transform 0.6s ease",
                  }}
                />
                <div className="absolute left-4 top-4 flex gap-2">
                  {product.organic && <Tag>Organic</Tag>}
                  {product.bestSeller && <Tag primary>Bestseller</Tag>}
                  {product.seasonal && <Tag>In Season</Tag>}
                </div>
                <button
                  type="button"
                  onClick={() => toggleWish(product.slug)}
                  className={`absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-background/90 backdrop-blur transition-colors ${wished ? "text-rose-500" : "text-muted-foreground hover:text-rose-500"}`}
                  aria-pressed={wished}
                  aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
                >
                  <Heart className={`size-5 ${wished ? "fill-current" : ""}`} />
                </button>
                <span className="absolute bottom-4 right-4 inline-flex items-center gap-1 rounded-full bg-background/85 px-2.5 py-1 text-[10px] font-medium text-muted-foreground backdrop-blur">
                  <ZoomIn className="size-3" /> Preview {activeImage + 1}/4
                </span>
              </motion.div>
              <div className="mt-4 grid grid-cols-4 gap-3">
                {galleryZoom.map((z, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActiveImage(i)}
                    className={`aspect-square overflow-hidden rounded-2xl ring-1 transition-all ${activeImage === i ? "ring-primary ring-2" : "ring-border/70 hover:ring-primary/40"}`}
                    aria-label={`Preview ${i + 1}`}
                  >
                    <img
                      src={product.image}
                      alt=""
                      className={`h-full w-full object-cover ${galleryPositions[i]}`}
                      style={{ transform: `scale(${z})` }}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
                {product.category}
              </p>
              <h1 className="mt-2 font-serif text-4xl md:text-5xl font-normal leading-tight text-foreground tracking-[-0.02em] text-balance">
                {product.name}
              </h1>
              <p className="mt-3 text-muted-foreground text-pretty leading-relaxed">
                {product.description}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                <div className="flex items-center gap-1">
                  <Star className="size-4 fill-amber-400 text-amber-400" />
                  <span className="font-semibold text-foreground">{product.rating}</span>
                  <span className="text-muted-foreground">({product.reviews} reviews)</span>
                </div>
                <span className="text-muted-foreground">·</span>
                <span className="text-muted-foreground">{product.origin}</span>
              </div>

              <div className="mt-8">
                <QuantitySelector product={product} grams={grams} onGramsChange={setGrams} />
              </div>

              <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="inline-flex items-center justify-between sm:justify-start gap-1 rounded-full border border-border bg-card p-1">
                  <button
                    onClick={() => setQty((n) => Math.max(1, n - 1))}
                    className="grid size-10 place-items-center rounded-full hover:bg-muted active:scale-95 transition-transform"
                    aria-label="Decrease qty"
                  >
                    −
                  </button>
                  <span className="w-10 text-center text-sm font-semibold tabular-nums">{qty}</span>
                  <button
                    onClick={() => setQty((n) => Math.min(20, n + 1))}
                    className="grid size-10 place-items-center rounded-full hover:bg-muted active:scale-95 transition-transform"
                    aria-label="Increase qty"
                  >
                    +
                  </button>
                </div>
                <button
                  ref={addBtnRef}
                  onClick={handleAdd}
                  className="flex flex-1 items-center justify-center gap-2 rounded-full bg-primary px-6 py-4 font-semibold text-primary-foreground shadow-[var(--shadow-soft)] transition-all hover:-translate-y-0.5 hover:scale-[1.02] active:translate-y-0 active:scale-90"
                >
                  <ShoppingBasket className="size-5" />
                  <span className="truncate">Add to basket · {formatINR(unitPrice * qty)}</span>
                </button>
              </div>


              <div className="mt-6 grid grid-cols-2 gap-3 text-xs text-muted-foreground">
                <MetaRow label="Origin" value={product.origin} />
                <MetaRow label="Shelf life" value={product.shelfLife} />
                <MetaRow label="Storage" value={product.storage} />
                <MetaRow label="Best for" value={product.cookingTips[0]} />
              </div>
            </div>
          </div>

          <NutritionVizPanel productName={product.name} grams={grams} scaled={scaled} />
          <AiNutritionChat productName={product.name} grams={grams} context={context} />

          {related.length > 0 && (
            <div className="mt-24">
              <h2 className="font-serif text-4xl font-normal text-foreground tracking-[-0.02em] mb-6">
                You might also like
              </h2>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {related.map((p: Product, i: number) => (
                  <ProductCard key={p.slug} product={p} index={i} />
                ))}
              </div>
            </div>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}

function Tag({ children, primary }: { children: React.ReactNode; primary?: boolean }) {
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider backdrop-blur ${
        primary ? "bg-primary text-primary-foreground" : "bg-background/90 text-primary"
      }`}
    >
      {children}
    </span>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-3">
      <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-xs text-foreground leading-snug">{value}</p>
    </div>
  );
}

function NutritionVizPanel({
  productName,
  grams,
  scaled,
}: {
  productName: string;
  grams: number;
  scaled: { label: string; value: number; unit: string }[];
}) {
  const macros = scaled.filter((n) => ["Protein", "Carbs", "Fats", "Fiber"].includes(n.label));
  const macroTotal = macros.reduce((s, m) => s + m.value, 0) || 1;
  const calories = scaled.find((n) => n.label === "Calories")?.value ?? 0;
  const withPct = scaled
    .filter((n) => DAILY_TARGETS[n.label] && n.label !== "Calories")
    .map((n) => {
      const t = DAILY_TARGETS[n.label];
      return { ...n, pct: Math.min(100, Math.round((n.value / t.target) * 100)), tone: t.tone };
    });

  return (
    <section
      className="mt-16 rounded-[2rem] border border-border/70 bg-card p-6 md:p-10"
      style={{ boxShadow: "var(--shadow-card)" }}
    >
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
            AI Nutrition Insights
          </p>
          <h3 className="mt-1 font-serif text-3xl md:text-4xl font-normal tracking-[-0.02em] text-foreground">
            What {formatWeight(grams)} of {productName} gives you
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Auto-scaled from source data. Percentages are of an adult daily reference intake.
          </p>
        </div>
        <div className="rounded-2xl bg-primary/10 px-4 py-3 text-primary">
          <p className="text-[10px] font-bold uppercase tracking-wider">Calories</p>
          <p className="font-serif text-3xl leading-none">
            {calories}
            <span className="ml-1 text-sm">kcal</span>
          </p>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.05fr_1fr]">
        <div className="rounded-3xl bg-gradient-to-br from-muted/60 to-background p-6 ring-1 ring-border/60">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Macro split
          </p>
          <div className="mt-4 flex h-4 w-full overflow-hidden rounded-full bg-muted">
            {macros.map((m) => {
              const tone = DAILY_TARGETS[m.label]?.tone ?? "bg-primary";
              const width = (m.value / macroTotal) * 100;
              return (
                <div
                  key={m.label}
                  className={tone}
                  style={{ width: `${width}%` }}
                  title={`${m.label} ${m.value}${m.unit}`}
                />
              );
            })}
          </div>
          <ul className="mt-5 grid grid-cols-2 gap-3 text-sm">
            {macros.map((m) => {
              const tone = DAILY_TARGETS[m.label]?.tone ?? "bg-primary";
              return (
                <li
                  key={m.label}
                  className="flex items-center gap-3 rounded-2xl bg-background/80 px-3 py-2 ring-1 ring-border/60"
                >
                  <span className={`size-2.5 rounded-full ${tone}`} />
                  <span className="flex-1 text-foreground font-medium">{m.label}</span>
                  <span className="font-serif text-lg text-foreground tabular-nums">
                    {m.value}
                    <span className="ml-0.5 text-xs text-muted-foreground">{m.unit}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-5 flex items-start gap-2 text-xs text-muted-foreground">
            <Info className="size-3.5 mt-0.5 shrink-0" />
            Macros scale linearly with weight. This isn't medical advice — consult a professional
            for dietary plans.
          </p>
        </div>

        <div className="rounded-3xl bg-gradient-to-br from-primary/5 via-background to-accent-warm/5 p-6 ring-1 ring-border/60">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Vitamins & minerals · % daily value
          </p>
          <ul className="mt-4 space-y-3">
            {withPct.slice(0, 8).map((n) => (
              <li key={n.label}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-medium text-foreground">{n.label}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {n.value}
                    <span className="ml-0.5">{n.unit}</span> ·{" "}
                    <span className="font-semibold text-foreground">{n.pct}%</span>
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
                  <motion.div
                    className={`h-full rounded-full ${n.tone}`}
                    initial={{ width: 0 }}
                    whileInView={{ width: `${Math.max(2, n.pct)}%` }}
                    viewport={{ once: true, margin: "-50px" }}
                    transition={{ duration: 0.9, ease: "easeOut" }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function buildContext(product: NonNullable<ReturnType<typeof getProduct>>, grams: number): string {
  return [
    `Description: ${product.description}`,
    `Category: ${product.category}. Origin: ${product.origin}.`,
    `Nutrition per 100g: ${product.nutrition.map((n) => `${n.label} ${n.value}${n.unit}`).join(", ")}.`,
    `Health benefits: ${product.benefits.join("; ")}.`,
    `Cooking tips: ${product.cookingTips.join("; ")}.`,
    `Storage: ${product.storage}. Shelf life: ${product.shelfLife}.`,
    `Selected weight: ${grams}g.`,
  ].join("\n");
}

const SUGGESTIONS = [
  "How much protein is in the selected weight?",
  "Is this good for diabetes?",
  "Suggest a quick weeknight recipe",
  "What vitamins does this provide?",
];

function AiNutritionChat({
  productName,
  grams,
  context,
}: {
  productName: string;
  grams: number;
  context: string;
}) {
  const call = useServerFn(nutritionChat);
  const { user } = useAuth();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setError(null);
    const next: Msg[] = [...messages, { role: "user", content: trimmed }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const res = await call({
        data: {
          productName,
          productContext: context,
          weightGrams: grams,
          messages: next,
        },
      });
      setMessages((m) => [...m, { role: "assistant", content: res.reply || "…" }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      className="mt-16 rounded-[2rem] border border-border/70 bg-gradient-to-br from-primary/5 via-background to-accent-warm/5 p-6 md:p-10"
      style={{ boxShadow: "var(--shadow-card)" }}
    >
      <div className="flex items-start gap-4">
        <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-primary to-primary-glow text-primary-foreground shadow-[var(--shadow-soft)]">
          <Sparkles className="size-5" />
        </span>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
            AI Nutrition Assistant
          </p>
          <h3 className="mt-1 font-serif text-3xl md:text-4xl font-normal text-foreground tracking-[-0.02em]">
            Ask anything about {productName}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Answers scale to your selected weight ({formatWeight(grams)}). Ask about calories,
            vitamins, health conditions, or recipes.
          </p>
        </div>
      </div>

      <div ref={listRef} className="mt-6 max-h-96 overflow-y-auto space-y-3 pr-1">
        {messages.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => send(s)}
                className="rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors"
              >
                {s}
              </button>
            ))}
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                m.role === "user"
                  ? "bg-primary text-primary-foreground"
                  : "bg-card text-foreground ring-1 ring-border/60"
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="rounded-2xl bg-card ring-1 ring-border/60 px-4 py-3 text-sm text-muted-foreground inline-flex items-center gap-2">
              <Loader2 className="size-4 animate-spin" /> Thinking…
            </div>
          </div>
        )}
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="mt-6 flex items-center gap-2 rounded-full border border-border bg-card p-1.5 shadow-[var(--shadow-card)]"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={user ? "e.g. Is this good for weight loss?" : "Sign in to ask the assistant"}
          disabled={!user}
          className="flex-1 bg-transparent px-4 py-2 text-sm outline-none placeholder:text-muted-foreground"
        />
        {user ? (
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            <Send className="size-4" /> Ask
          </button>
        ) : (
          <Link
            to="/auth"
            search={{ redirect: undefined }}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            <Send className="size-4" /> Sign in
          </Link>
        )}
      </form>
    </section>
  );
}
