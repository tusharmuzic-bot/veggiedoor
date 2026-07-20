import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Clock, Leaf, Search, ShieldCheck, Sparkles, Star, Truck, Salad, Carrot, Sprout, Grape, Apple, Flower2, Wheat } from "lucide-react";
import { motion } from "framer-motion";
import { useDeferredValue, useMemo, useState } from "react";
import heroImage from "@/assets/hero-harvest.jpg";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { ProductCard } from "@/components/veggie/ProductCard";
import { BESTSELLERS, CATEGORIES, SEASONAL_PICKS, searchProducts } from "@/lib/veggie-data";

const CATEGORY_ICONS: Record<string, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  leafy: Salad,
  root: Carrot,
  seasonal: Wheat,
  organic: Sprout,
  exotic: Grape,
  fruits: Apple,
  herbs: Leaf,
  essentials: Flower2,
};

export const Route = createFileRoute("/")({
  component: Home,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://hello-world-hug-3012.lovable.app/" },
    ],
    links: [
      { rel: "canonical", href: "https://hello-world-hug-3012.lovable.app/" },
      { rel: "preload", as: "image", href: heroImage, fetchpriority: "high" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQS.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }),
      },
    ],
  }),
});

const TRUST = [
  { icon: Leaf, label: "Farm Fresh", note: "Harvested at dawn" },
  { icon: Truck, label: "Same-Day Delivery", note: "In under 4 hours" },
  { icon: ShieldCheck, label: "Quality Checked", note: "42-point inspection" },
  { icon: Sparkles, label: "AI Nutrition", note: "Guidance on every product" },
];

const TESTIMONIALS = [
  { name: "Anika R.", quote: "The kale was still cold in the box. I've cancelled every other grocery service — VeggieDoor is that good.", city: "Bengaluru" },
  { name: "Marcus O.", quote: "The AI nutrition assistant is my favorite hidden feature. It answered a diabetes question about tomatoes better than my app.", city: "London" },
  { name: "Priya S.", quote: "Rainbow carrots so sweet my kids ate them raw. Delivery landed within the exact 20-minute window.", city: "Mumbai" },
];

const FAQS = [
  { q: "How fresh are your vegetables?", a: "Every order is picked from partner farms within 24 hours of delivery — most within 12. Our cold-chain packing keeps produce at optimal temperature the entire way." },
  { q: "Can I schedule delivery for a specific time?", a: "Yes. Pick any 20-minute slot up to two weeks out, from morning to late night — perfect for meal planning or a dinner party." },
  { q: "What if something isn't perfect?", a: "Our 100% Fresh Guarantee means we refund or replace any item you're not delighted with — no questions, no receipts needed." },
  { q: "Is packaging sustainable?", a: "Insulated, plant-based liners and paper cartons. Everything is compostable or curbside recyclable, and we credit you when you return crates." },
  { q: "How does the AI nutrition assistant work?", a: "On every product page you can ask about calories, vitamins, benefits, cooking tips or health conditions. Answers scale to the weight you select." },
];

function Home() {
  const featured = BESTSELLERS;
  const seasonal = SEASONAL_PICKS;
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const deferredQ = useDeferredValue(q);
  const suggestions = useMemo(
    () => (deferredQ.trim() ? searchProducts(deferredQ) : []),
    [deferredQ],
  );

  function submitSearch() {
    const hit = suggestions[0];
    if (hit) navigate({ to: "/product/$slug", params: { slug: hit.slug } });
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-2">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
              <span className="grid size-4 place-items-center rounded-full bg-primary/15 text-primary">
                <Leaf className="size-2.5" />
              </span>
              Harvested this morning · Delivering across your city
            </div>
            <h1 className="mt-6 font-serif text-[3.25rem] font-normal leading-[0.95] tracking-[-0.03em] text-foreground text-balance sm:text-7xl md:text-[5.25rem] lg:text-[6.25rem]">
              Sourced from the soil,{" "}
              <em className="not-italic text-primary">delivered in hours.</em>
            </h1>
            <p className="mt-6 max-w-xl text-base sm:text-lg text-muted-foreground leading-relaxed text-pretty font-sans">
              Farm-fresh vegetables, fruits and herbs — direct from growers in your region. Same-day delivery, honest prices, and an AI nutrition assistant on every product.
            </p>

            <form
              onSubmit={(e) => { e.preventDefault(); submitSearch(); }}
              className="relative mt-8 max-w-xl"
            >
              <label htmlFor="hero-search" className="sr-only">Search products</label>
              <div className="flex items-center rounded-full border border-border bg-card p-1.5 shadow-[var(--shadow-card)] focus-within:ring-2 focus-within:ring-primary/30 focus-within:border-primary/40">
                <Search className="ml-3 size-4 text-muted-foreground" aria-hidden />
                <input
                  id="hero-search"
                  type="text"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search heirloom tomatoes, kale…"
                  className="flex-1 bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground"
                />
                  <button type="submit" className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground min-h-11 transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2">Find</button>
              </div>
              {suggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-2 max-h-80 overflow-auto rounded-2xl border border-border/70 bg-card p-2 shadow-[var(--shadow-card)] z-40">
                  {suggestions.map((r) => (
                    <button
                      type="button"
                      key={r.slug}
                      onClick={() => navigate({ to: "/product/$slug", params: { slug: r.slug } })}
                      className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-muted"
                    >
                      <img src={r.image} alt="" className="size-10 rounded-lg object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground truncate">{r.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{r.tagline}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </form>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2">
                Instant Delivery <ArrowRight className="size-4" aria-hidden />
              </button>
              <button className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-border bg-card px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2">
                <Clock className="size-4" aria-hidden /> Schedule for Later
              </button>
            </div>

            <dl className="mt-10 grid max-w-md grid-cols-3 gap-6">
              {[
                { k: "12", v: "Local farms" },
                { k: "4h", v: "Avg delivery" },
                { k: "4.9★", v: "Customer rating" },
              ].map((s) => (
                <div key={s.v}>
                  <dt className="font-serif text-4xl font-normal text-primary tracking-tight leading-none">{s.k}</dt>
                  <dd className="mt-2 text-[10px] sm:text-xs text-muted-foreground uppercase tracking-[0.18em] font-semibold">{s.v}</dd>
                </div>
              ))}
            </dl>
          </motion.div>

          <motion.div className="relative" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, delay: 0.1 }}>
            <div className="absolute -inset-8 -z-10 rounded-[3rem] bg-gradient-to-br from-primary/10 via-accent-warm/10 to-transparent blur-3xl" />
            <div className="overflow-hidden rounded-[2.5rem] ring-1 ring-border/70 shadow-[var(--shadow-card)]">
              <img
                src={heroImage}
                alt="Overhead shot of fresh vegetables and fruits"
                width={1600}
                height={1200}
                fetchPriority="high"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </div>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.6 }}
              className="absolute -bottom-6 -left-6 hidden max-w-[220px] rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:block"
            >
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <span className="size-2 animate-pulse rounded-full bg-primary" /> Live order
              </div>
              <p className="mt-2 text-sm font-semibold text-foreground">Arriving in <span className="text-primary">14 min</span></p>
              <p className="text-xs text-muted-foreground">Basket of 8 items</p>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.8 }}
              className="absolute -top-4 -right-4 hidden rounded-2xl border border-border bg-card p-3 shadow-[var(--shadow-card)] sm:block"
            >
              <div className="flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Sparkles className="size-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-foreground">AI Nutrition</p>
                  <p className="text-[10px] text-muted-foreground">On every product</p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Trust strip */}
      <section className="border-y border-border/60 bg-card/40">
        <div className="mx-auto max-w-7xl grid grid-cols-2 gap-6 px-6 py-8 md:grid-cols-4">
          {TRUST.map((t) => (
            <div key={t.label} className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <t.icon className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground truncate">{t.label}</p>
                <p className="text-xs text-muted-foreground truncate">{t.note}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-20">
          <div className="flex items-end justify-between mb-10">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Shop by category</p>
              <h2 className="mt-2 font-serif text-5xl md:text-6xl font-normal text-foreground tracking-[-0.02em] leading-[0.95]">Curated categories</h2>
          </div>
        </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            {CATEGORIES.map((c, i) => {
              const Icon = CATEGORY_ICONS[c.slug] ?? Leaf;
              return (
              <motion.div
                key={c.slug}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.05 }}
              >
              <Link
              to="/category/$slug"
              params={{ slug: c.slug }}
              className="group flex flex-col items-center focus-visible:outline-none"
            >
              <div className="aspect-square w-full overflow-hidden rounded-2xl bg-card ring-1 ring-border/70 grid place-items-center transition-all group-hover:-translate-y-1 group-hover:ring-primary/50 group-hover:bg-primary/[0.04] group-focus-visible:ring-2 group-focus-visible:ring-primary">
              <Icon className="size-8 sm:size-9 text-primary transition-transform group-hover:scale-110" strokeWidth={1.5} aria-hidden="true" />
              </div>
              <p className="mt-3 text-sm font-semibold text-foreground text-center tracking-tight">{c.name}</p>
            </Link>
              </motion.div>
              );
            })}
        </div>
      </section>

      {/* Featured products */}
      <section className="bg-muted/30 border-y border-border/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-20">
          <div className="flex items-end justify-between mb-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Today's harvest</p>
                <h2 className="mt-2 font-serif text-5xl md:text-6xl font-normal text-foreground tracking-[-0.02em] leading-[0.95]">Bestsellers this week</h2>
            </div>
            <Link to="/category/$slug" params={{ slug: "seasonal" }} className="hidden sm:inline text-sm font-medium text-primary hover:underline underline-offset-4">
              Browse all →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {featured.map((p, i) => <ProductCard key={p.slug} product={p} index={i} />)}
          </div>
        </div>
      </section>

        {/* Seasonal */}
        {seasonal.length > 0 && (
          <section className="mx-auto max-w-7xl px-4 sm:px-6 py-20">
            <div className="flex items-end justify-between mb-10">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">At their peak</p>
                <h2 className="mt-2 font-serif text-5xl md:text-6xl font-normal text-foreground tracking-[-0.02em] leading-[0.95]">In season right now</h2>
              </div>
              <Link to="/category/$slug" params={{ slug: "seasonal" }} className="hidden sm:inline text-sm font-medium text-primary hover:underline underline-offset-4">
                See all →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {seasonal.map((p, i) => <ProductCard key={p.slug} product={p} index={i} />)}
            </div>
          </section>
        )}

      {/* Why VeggieDoor */}
      <section className="mx-auto max-w-7xl px-6 py-24">
        <div className="grid gap-12 md:grid-cols-3">
          {[
            { icon: ShieldCheck, title: "Certified harvest", body: "Every partner farm passes a 42-point soil and water quality assessment before joining VeggieDoor." },
            { icon: Truck, title: "Cold-chain speed", body: "Temperature-controlled transit locks in nutrition and crispness from field to your kitchen." },
            { icon: Sparkles, title: "AI Nutrition Assistant", body: "Ask anything about calories, vitamins, benefits or recipes — answers scale to the weight you pick." },
          ].map((f) => (
            <div key={f.title}>
              <span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary">
                <f.icon className="size-5" />
              </span>
                <h3 className="mt-6 font-serif text-3xl font-normal text-foreground tracking-tight">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed max-w-sm">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Testimonials */}
      <section className="bg-card border-y border-border/60">
        <div className="mx-auto max-w-7xl px-6 py-24">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Loved by kitchens</p>
            <h2 className="mt-2 font-serif text-5xl md:text-6xl font-normal text-foreground tracking-[-0.02em] leading-[0.95] max-w-2xl">Real reviews from real customers.</h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {TESTIMONIALS.map((t) => (
              <figure key={t.name} className="rounded-3xl border border-border/60 bg-background p-6" style={{ boxShadow: "var(--shadow-card)" }}>
                <div className="flex gap-1 text-amber-400">
                  {[...Array(5)].map((_, i) => <Star key={i} className="size-4 fill-current" />)}
                </div>
                <blockquote className="mt-4 text-sm leading-relaxed text-foreground">"{t.quote}"</blockquote>
                <figcaption className="mt-6 text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">{t.name}</span> · {t.city}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-4xl px-6 py-24">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Questions</p>
            <h2 className="mt-2 font-serif text-4xl md:text-5xl font-black text-foreground tracking-tight">Everything you might ask.</h2>
        </div>
        <div className="mt-12 space-y-3">
          {FAQS.map((f) => (
            <details key={f.q} className="group rounded-2xl border border-border/60 bg-card p-5 open:shadow-[var(--shadow-card)]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-foreground">
                {f.q}
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-primary transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-sm text-muted-foreground leading-relaxed">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
      </main>
      <Footer />
    </div>
  );
}
