import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useRef, useState, useEffect } from "react";
import { ArrowLeft, ShoppingBasket, Sparkles, Send, Loader2, Star, Info } from "lucide-react";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { ProductCard } from "@/components/veggie/ProductCard";
import type { Product } from "@/lib/veggie-data";
import {
  formatWeight, getProduct, priceFor, PRODUCTS, scaleNutrition,
} from "@/lib/veggie-data";
import { nutritionChat } from "@/lib/ai-chat.functions";

export const Route = createFileRoute("/product/$slug")({
  loader: ({ params }) => {
    const product = getProduct(params.slug);
    if (!product) throw notFound();
    const related = PRODUCTS.filter((p) => p.category === product.category && p.slug !== product.slug).slice(0, 4);
    return { product, related };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.product.name} — VeggieDoor` },
          { name: "description", content: `${loaderData.product.name} — ${loaderData.product.tagline}. ${loaderData.product.description}`.slice(0, 158) },
          { property: "og:title", content: `${loaderData.product.name} — VeggieDoor` },
          { property: "og:description", content: `${loaderData.product.tagline}. ${loaderData.product.description}`.slice(0, 200) },
          { property: "og:url", content: `https://hello-world-hug-3012.lovable.app/product/${loaderData.product.slug}` },
          { property: "og:type", content: "product" },
        ]
      : [],
    links: loaderData
      ? [{ rel: "canonical", href: `https://hello-world-hug-3012.lovable.app/product/${loaderData.product.slug}` }]
      : [],
    scripts: loaderData
      ? [
          {
            type: "application/ld+json",
            children: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Product",
              name: loaderData.product.name,
              description: loaderData.product.description,
              image: `https://hello-world-hug-3012.lovable.app${loaderData.product.image}`,
              category: loaderData.product.category,
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: loaderData.product.rating,
                reviewCount: loaderData.product.reviews,
              },
              offers: {
                "@type": "Offer",
                price: loaderData.product.price.toFixed(2),
                priceCurrency: "USD",
                availability: "https://schema.org/InStock",
                url: `https://hello-world-hug-3012.lovable.app/product/${loaderData.product.slug}`,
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
        <Link to="/" className="mt-4 inline-block text-primary underline">Back home</Link>
      </div>
    </div>
  ),
  notFoundComponent: () => (
    <div className="min-h-screen grid place-items-center p-6 text-center">
      <div>
        <h1 className="font-serif text-3xl">Product not found</h1>
        <Link to="/" className="mt-4 inline-block text-primary underline">Back to market</Link>
      </div>
    </div>
  ),
});

type Msg = { role: "user" | "assistant"; content: string };

function ProductPage() {
  const { product, related } = Route.useLoaderData();
  const [grams, setGrams] = useState(product.defaultWeight);
  const scaled = useMemo(() => scaleNutrition(product.nutrition, grams), [product, grams]);
  const price = useMemo(() => priceFor(product, grams), [product, grams]);
  const context = useMemo(() => buildContext(product, grams), [product, grams]);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main>
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-8">
        <Link to="/category/$slug" params={{ slug: product.category }} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Back to category
        </Link>

        <div className="mt-6 grid gap-12 lg:grid-cols-12">
          {/* Gallery */}
          <div className="lg:col-span-7">
            <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-muted ring-1 ring-border/70"
              style={{ boxShadow: "var(--shadow-card)" }}>
              <img src={product.image} alt={product.name} className="h-full w-full object-cover" />
              <div className="absolute left-4 top-4 flex gap-2">
                {product.organic && <Tag>Organic</Tag>}
                {product.bestSeller && <Tag primary>Bestseller</Tag>}
                {product.seasonal && <Tag>In Season</Tag>}
              </div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="aspect-square overflow-hidden rounded-2xl ring-1 ring-border/70 bg-muted">
                  <img
                    src={product.image}
                    alt=""
                    className="h-full w-full object-cover"
                    style={{ transform: `scale(${1 + i * 0.15})` }}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Info */}
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">{product.category}</p>
            <h1 className="mt-2 font-serif text-4xl md:text-5xl font-semibold leading-tight text-foreground text-balance">{product.name}</h1>
            <p className="mt-3 text-muted-foreground text-pretty">{product.description}</p>

            <div className="mt-5 flex items-center gap-4 text-sm">
              <div className="flex items-center gap-1">
                <Star className="size-4 fill-amber-400 text-amber-400" />
                <span className="font-medium text-foreground">{product.rating}</span>
                <span className="text-muted-foreground">({product.reviews} reviews)</span>
              </div>
              <span className="text-muted-foreground">·</span>
              <span className="text-muted-foreground">{product.origin}</span>
            </div>

            {/* Weight selector */}
            <div className="mt-8">
              <p className="text-sm font-semibold mb-3">Select weight</p>
              <div className="flex flex-wrap gap-2">
                {product.weights.map((w: number) => (
                  <button
                    key={w}
                    onClick={() => setGrams(w)}
                    className={`rounded-full px-4 py-2 text-sm font-medium ring-1 transition-colors ${
                      grams === w
                        ? "bg-primary/10 ring-primary text-primary"
                        : "bg-card ring-border text-muted-foreground hover:text-foreground hover:ring-primary/40"
                    }`}
                  >
                    {formatWeight(w)}
                  </button>
                ))}
              </div>
            </div>

            {/* Nutrition */}
            <div className="mt-8 rounded-3xl border border-border/70 bg-card p-6" style={{ boxShadow: "var(--shadow-card)" }}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">Nutrition for {formatWeight(grams)}</h3>
                <span className="text-xs text-muted-foreground">Auto-scaled</span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {scaled.map((n) => (
                  <div key={n.label} className="rounded-2xl bg-muted/60 p-3">
                    <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{n.label}</p>
                    <p className="mt-1 text-lg font-semibold text-foreground">
                      {n.value}<span className="ml-0.5 text-xs font-medium text-muted-foreground">{n.unit}</span>
                    </p>
                  </div>
                ))}
              </div>
              <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
                <Info className="size-3.5 mt-0.5 shrink-0" />
                Values are approximate and scale linearly with weight. Consult a professional for medical dietary advice.
              </p>
            </div>

            {/* Add to basket */}
            <button className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-4 font-semibold text-primary-foreground shadow-[var(--shadow-soft)] transition-transform hover:-translate-y-0.5">
              <ShoppingBasket className="size-5" />
              Add to basket — ${price.toFixed(2)}
            </button>

            {/* Meta */}
            <div className="mt-6 grid grid-cols-2 gap-3 text-xs text-muted-foreground">
              <MetaRow label="Origin" value={product.origin} />
              <MetaRow label="Shelf life" value={product.shelfLife} />
              <MetaRow label="Storage" value={product.storage} />
              <MetaRow label="Best for" value={product.cookingTips[0]} />
            </div>
          </div>
        </div>

        {/* AI chat */}
        <AiNutritionChat productName={product.name} grams={grams} context={context} />

        {/* Related */}
        {related.length > 0 && (
          <div className="mt-24">
            <h2 className="font-serif text-3xl font-semibold text-foreground mb-6">You might also like</h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((p: Product, i: number) => <ProductCard key={p.slug} product={p} index={i} />)}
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
    <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider backdrop-blur ${
      primary ? "bg-primary text-primary-foreground" : "bg-background/90 text-primary"
    }`}>{children}</span>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card p-3">
      <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 text-xs text-foreground leading-snug">{value}</p>
    </div>
  );
}

function buildContext(product: ReturnType<typeof getProduct> extends infer T ? Exclude<T, undefined> : never, grams: number): string {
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

function AiNutritionChat({ productName, grams, context }: { productName: string; grams: number; context: string }) {
  const call = useServerFn(nutritionChat);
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
      const res = await call({ data: {
        productName, productContext: context, weightGrams: grams, messages: next,
      }});
      setMessages((m) => [...m, { role: "assistant", content: res.reply || "…" }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mt-16 rounded-3xl border border-border/70 bg-gradient-to-br from-primary/5 via-background to-accent-warm/5 p-6 md:p-10" style={{ boxShadow: "var(--shadow-card)" }}>
      <div className="flex items-start gap-4">
        <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-primary to-primary-glow text-primary-foreground shadow-[var(--shadow-soft)]">
          <Sparkles className="size-5" />
        </span>
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">AI Nutrition Assistant</p>
          <h3 className="mt-1 font-serif text-2xl md:text-3xl font-semibold text-foreground">Ask anything about {productName}</h3>
          <p className="mt-1 text-sm text-muted-foreground">Answers scale to your selected weight ({formatWeight(grams)}). Ask about calories, vitamins, health conditions, or recipes.</p>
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
            <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
              m.role === "user"
                ? "bg-primary text-primary-foreground"
                : "bg-card text-foreground ring-1 ring-border/60"
            }`}>{m.content}</div>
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
        onSubmit={(e) => { e.preventDefault(); send(input); }}
        className="mt-6 flex items-center gap-2 rounded-full border border-border bg-card p-1.5 shadow-[var(--shadow-card)]"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="e.g. Is this good for weight loss?"
          className="flex-1 bg-transparent px-4 py-2 text-sm outline-none placeholder:text-muted-foreground"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          <Send className="size-4" /> Ask
        </button>
      </form>
    </section>
  );
}