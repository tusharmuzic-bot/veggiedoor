import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Clock, MapPin, Truck, Leaf, ArrowRight, ShoppingBasket, LayoutGrid } from "lucide-react";
import { PageShell } from "@/components/veggie/PageShell";
import { seoHead, breadcrumbLd, absUrl } from "@/lib/seo-head";
import type { Area } from "@/lib/delivery-areas";
import { AREAS, DELIVERY_SLOTS, findAreaBySlug, nearbyAreas } from "@/lib/delivery-areas";
import { useEffect } from "react";

export const Route = createFileRoute("/delivery-areas/$area")({
  loader: ({ params }): { area: Area; nearby: Area[] } => {
    const area = findAreaBySlug(params.area);
    if (!area) throw notFound();
    return { area, nearby: nearbyAreas(area.slug) };
  },
  head: ({ params, loaderData }) => {
    if (!loaderData) {
      return {
        meta: [{ title: "Area not covered — VeggieDoor" }, { name: "robots", content: "noindex" }],
      };
    }
    const { area } = loaderData;
    return {
      ...seoHead({
        path: `/delivery-areas/${params.area}`,
        title: `Vegetable Delivery in ${area.name}, Jammu (${area.pincode}) — VeggieDoor`,
        description: `Order farm-fresh vegetables, fruits and herbs online in ${area.name}, Jammu ${area.pincode}. Same-day delivery in ${area.window}, with morning, afternoon, evening and night slots.`,
      }),
      scripts: [
        breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Delivery Areas", path: "/delivery-areas" },
          { name: area.name, path: `/delivery-areas/${area.slug}` },
        ]),
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Service",
            "serviceType": "Vegetable and Grocery Delivery",
            "provider": {
              "@type": "GroceryStore",
              "@id": absUrl("/#localbusiness"),
              "name": "VeggieDoor",
              "url": absUrl("/"),
              "telephone": "+91-8803793236",
              "address": {
                "@type": "PostalAddress",
                "streetAddress": "Rampura, Gandhi Nagar",
                "addressLocality": "Jammu",
                "addressRegion": "Jammu & Kashmir",
                "postalCode": "180004",
                "addressCountry": "IN"
              }
            },
            "areaServed": {
              "@type": "Place",
              "name": `${area.name}, Jammu`,
              "address": {
                "@type": "PostalAddress",
                "addressLocality": "Jammu",
                "addressRegion": "Jammu & Kashmir",
                "postalCode": area.pincode,
                "addressCountry": "IN"
              }
            },
            "hasDeliveryMethod": "http://purl.org/goodrelations/v1#DeliveryModeOwnFleet"
          }),
        },
      ],
    };
  },
  component: AreaPage,
  notFoundComponent: AreaNotFound,
});

function AreaPage() {
  const { area, nearby } = Route.useLoaderData() as { area: Area; nearby: Area[] };

  useEffect(() => {
    (window as any).posthog?.capture("delivery_area_viewed", {
      area_name: area.name,
      pincode: area.pincode,
      slug: area.slug,
    });
  }, [area.slug]);

  return (
    <PageShell
      eyebrow={`Jammu · ${area.pincode}`}
      title={`Vegetable Delivery in ${area.name}, Jammu`}
      description={`Farm-picked in the morning, at your door in ${area.name} the same day — typically within ${area.window}.`}
    >
      <nav aria-label="Breadcrumb" className="-mt-4 text-center text-sm text-muted-foreground">
        <Link to="/" className="hover:text-foreground">
          Home
        </Link>
        <span className="mx-2">/</span>
        <Link to="/delivery-areas" className="hover:text-foreground">
          Delivery Areas
        </Link>
        <span className="mx-2">/</span>
        <span className="text-foreground">{area.name}</span>
      </nav>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { Icon: Clock, k: area.window, v: "Typical delivery window" },
          { Icon: MapPin, k: area.pincode, v: `Pincode served in ${area.name}` },
          { Icon: Truck, k: "4 slots", v: "Morning to night, 7 days a week" },
        ].map(({ Icon, k, v }) => (
          <div key={v} className="rounded-2xl border border-border/60 bg-card/60 p-6 backdrop-blur">
            <Icon className="size-5 text-primary" />
            <div className="mt-3 font-serif text-3xl font-bold text-foreground">{k}</div>
            <div className="text-sm text-muted-foreground">{v}</div>
          </div>
        ))}
      </section>

      <section className="rounded-3xl border border-border/60 bg-card/60 backdrop-blur p-8">
        <h2 className="font-serif text-3xl font-bold text-foreground">
          Delivery slots for {area.name}
        </h2>
        <p className="mt-2 text-muted-foreground">
          Choose a slot at checkout. Orders placed before a slot closes are picked and packed the
          same day from our partner farms outside Jammu.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {DELIVERY_SLOTS.map((s) => (
            <div
              key={s.label}
              className="rounded-2xl border border-border/60 bg-background/60 p-5 flex items-start gap-3"
            >
              <Clock className="size-4 text-primary mt-1 shrink-0" />
              <div>
                <div className="text-sm font-semibold text-foreground">
                  {s.label} · {s.time}
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">{s.note}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-6 md:grid-cols-5">
        <div className="md:col-span-3 rounded-3xl border border-border/60 bg-card/60 backdrop-blur overflow-hidden shadow-[var(--shadow-card)]">
          <iframe
            title={`VeggieDoor delivery coverage — ${area.name}, Jammu`}
            src={`https://www.google.com/maps?q=${encodeURIComponent(
              `${area.name} Jammu ${area.pincode}`,
            )}&z=13&output=embed`}
            className="w-full h-[360px] border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
        <div className="md:col-span-2 rounded-3xl border border-border/60 bg-card/60 backdrop-blur p-6">
          <h2 className="font-serif text-2xl font-bold text-foreground">
            How delivery works in {area.name}
          </h2>
          <ol className="mt-4 space-y-4 text-sm text-muted-foreground">
            <li>
              <span className="font-semibold text-foreground">1. Build your basket.</span> Browse
              vegetables, fruits and herbs priced by weight.
            </li>
            <li>
              <span className="font-semibold text-foreground">2. Enter pincode {area.pincode}.</span>{" "}
              Checkout confirms {area.name} is in coverage before you pay.
            </li>
            <li>
              <span className="font-semibold text-foreground">3. Pick a slot.</span> Morning,
              afternoon, evening or night — usually delivered in {area.window}.
            </li>
            <li>
              <span className="font-semibold text-foreground">4. Track live.</span> Follow your
              rider on the map right up to your door.
            </li>
          </ol>
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Link
              to="/shop"
              search={{ q: "", category: undefined, mode: "instant" }}
              onClick={() => {
                (window as any).posthog?.capture("delivery_area_cta_clicked", {
                  area_name: area.name,
                  target: "shop",
                });
              }}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-4 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <ShoppingBasket className="size-4" />
              Order in {area.name}
            </Link>
            <Link
              to="/shop"
              search={{ q: "", category: "seasonal", mode: "instant" }}
              onClick={() => {
                (window as any).posthog?.capture("delivery_area_cta_clicked", {
                  area_name: area.name,
                  target: "menu",
                });
              }}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-border/60 bg-background/60 px-6 py-4 text-sm font-bold text-foreground transition-all hover:bg-accent active:scale-[0.98]"
            >
              <LayoutGrid className="size-4" />
              View Menu
            </Link>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-border/60 bg-card/60 backdrop-blur p-8">
        <div className="flex items-center gap-2">
          <Leaf className="size-5 text-primary" />
          <h2 className="font-serif text-3xl font-bold text-foreground">
            What {area.name} households order most
          </h2>
        </div>
        <p className="mt-2 text-muted-foreground">
          Daily staples move fastest here — leafy greens, everyday vegetables and cooking herbs.
          Browse a category to see what is in season this week.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {[
            { slug: "leafy-greens", name: "Leafy Greens" },
            { slug: "root", name: "Root Vegetables" },
            { slug: "herbs", name: "Herbs" },
            { slug: "fruits", name: "Fruits" },
            { slug: "seasonal", name: "Seasonal" },
          ].map((c) => (
            <Link
              key={c.slug}
              to="/category/$slug"
              params={{ slug: c.slug }}
              className="rounded-full border border-border/70 bg-background/60 px-4 py-2 text-sm font-semibold text-foreground hover:bg-accent transition-colors"
            >
              {c.name}
            </Link>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-border/60 bg-card/60 backdrop-blur p-8">
        <h2 className="font-serif text-3xl font-bold text-foreground">Nearby areas we deliver to</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {nearby.map((a) => (
            <Link
              key={a.slug}
              to="/delivery-areas/$area"
              params={{ area: a.slug }}
              onClick={() => {
                (window as any).posthog?.capture("delivery_area_nearby_clicked", {
                  from_area: area.slug,
                  to_area: a.slug,
                });
              }}
              className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-background/60 px-4 py-3 hover:bg-accent transition-colors"
            >
              <span>
                <span className="block text-sm font-semibold text-foreground">
                  Vegetable delivery in {a.name}
                </span>
                <span className="block text-xs text-muted-foreground">Pincode {a.pincode}</span>
              </span>
              <span className="rounded-full bg-primary/10 text-primary text-[11px] font-semibold px-2.5 py-1">
                {a.window}
              </span>
            </Link>
          ))}
        </div>
        <Link
          to="/delivery-areas"
          onClick={() => {
            (window as any).posthog?.capture("delivery_area_back_to_hub_clicked", {
              from_area: area.slug,
            });
          }}
          className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
        >
          See all {AREAS.length} areas we cover <ArrowRight className="size-4" />
        </Link>
      </section>
    </PageShell>
  );
}

function AreaNotFound() {
  return (
    <PageShell
      eyebrow="Coverage"
      title="We don't deliver here yet"
      description="This area isn't part of our Jammu coverage right now — check the full list or request your neighbourhood."
    >
      <div className="text-center">
        <Link
          to="/delivery-areas"
          className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          See all delivery areas <ArrowRight className="size-4" />
        </Link>
      </div>
    </PageShell>
  );
}
