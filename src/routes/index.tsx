import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Clock, Leaf, Search, ShieldCheck, Sparkles, Star, Truck } from "lucide-react";
import heroImage from "@/assets/hero-harvest.jpg";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { ProductCard } from "@/components/veggie/ProductCard";
import { CATEGORIES, PRODUCTS } from "@/lib/veggie-data";

export const Route = createFileRoute("/")({
  component: Home,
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
  const featured = PRODUCTS.slice(0, 4);
  return (
    <div className="min-h-screen bg-background">
      <Header />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-2">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
              <span className="grid size-4 place-items-center rounded-full bg-primary/15 text-primary">
                <Leaf className="size-2.5" />
              </span>
              Harvested this morning · Delivering across your city
            </div>
            <h1 className="mt-6 font-[Fraunces] text-5xl font-semibold leading-[1.05] tracking-tight text-foreground text-balance md:text-7xl">
              Sourced from the soil, <span className="text-primary italic">delivered in hours.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground leading-relaxed text-pretty">
              Farm-fresh vegetables, fruits and herbs — direct from growers in your region. Same-day delivery, honest prices, and an AI nutrition assistant on every product.
            </p>

            <div className="mt-8 flex max-w-xl items-center rounded-full border border-border bg-card p-1.5 shadow-[var(--shadow-card)]">
              <Search className="ml-3 size-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search heirloom tomatoes, kale…"
                className="flex-1 bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground"
              />
              <button className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Find</button>
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] transition-transform hover:-translate-y-0.5">
                Instant Delivery <ArrowRight className="size-4" />
              </button>
              <button className="inline-flex items-center justify-center gap-2 rounded-full border border-border bg-card px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-muted">
                <Clock className="size-4" /> Schedule for Later
              </button>
            </div>

            <dl className="mt-10 grid max-w-md grid-cols-3 gap-6">
              {[
                { k: "12", v: "Local farms" },
                { k: "4h", v: "Avg delivery" },
                { k: "4.9★", v: "Customer rating" },
              ].map((s) => (
                <div key={s.v}>
                  <dt className="font-[Fraunces] text-2xl font-semibold text-primary">{s.k}</dt>
                  <dd className="text-xs text-muted-foreground uppercase tracking-wider">{s.v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative">
            <div className="absolute -inset-8 -z-10 rounded-[3rem] bg-gradient-to-br from-primary/10 via-accent-warm/10 to-transparent blur-3xl" />
            <div className="overflow-hidden rounded-[2.5rem] ring-1 ring-border/70 shadow-[var(--shadow-card)]">
              <img
                src={heroImage}
                alt="Overhead shot of fresh vegetables and fruits"
                width={1600}
                height={1200}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="absolute -bottom-6 -left-6 hidden max-w-[220px] rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:block">
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <span className="size-2 animate-pulse rounded-full bg-primary" /> Live order
              </div>
              <p className="mt-2 text-sm font-semibold text-foreground">Arriving in <span className="text-primary">14 min</span></p>
              <p className="text-xs text-muted-foreground">Basket of 8 items</p>
            </div>
          </div>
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
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">Shop by category</p>
            <h2 className="mt-2 font-[Fraunces] text-3xl md:text-4xl font-semibold text-foreground">Curated categories</h2>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
          {CATEGORIES.map((c) => (
            <Link
              key={c.slug}
              to="/category/$slug"
              params={{ slug: c.slug }}
              className="group flex flex-col items-center"
            >
              <div className={`aspect-square w-full overflow-hidden rounded-2xl bg-gradient-to-br ${c.gradient} ring-1 ring-border/70 grid place-items-center text-5xl transition-all group-hover:-translate-y-1 group-hover:ring-primary/30`}
                style={{ boxShadow: "var(--shadow-card)" }}>
                <span aria-hidden>{c.emoji}</span>
              </div>
              <p className="mt-3 text-sm font-medium text-foreground text-center">{c.name}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured products */}
      <section className="bg-muted/30 border-y border-border/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-20">
          <div className="flex items-end justify-between mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">Today's harvest</p>
              <h2 className="mt-2 font-[Fraunces] text-3xl md:text-4xl font-semibold text-foreground">Trending this week</h2>
            </div>
            <Link to="/category/$slug" params={{ slug: "seasonal" }} className="hidden sm:inline text-sm font-medium text-primary hover:underline underline-offset-4">
              Browse all →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featured.map((p) => <ProductCard key={p.slug} product={p} />)}
          </div>
        </div>
      </section>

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
              <h3 className="mt-6 font-[Fraunces] text-2xl font-semibold text-foreground">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed max-w-sm">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Testimonials */}
      <section className="bg-card border-y border-border/60">
        <div className="mx-auto max-w-7xl px-6 py-24">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">Loved by kitchens</p>
          <h2 className="mt-2 font-[Fraunces] text-3xl md:text-4xl font-semibold text-foreground max-w-2xl">Real reviews from real customers.</h2>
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
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">Questions</p>
          <h2 className="mt-2 font-[Fraunces] text-3xl md:text-4xl font-semibold text-foreground">Everything you might ask.</h2>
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

      <Footer />
    </div>
  );
}
