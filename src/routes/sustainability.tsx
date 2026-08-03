import { seoHead } from "@/lib/seo-head";
import { createFileRoute } from "@tanstack/react-router";
import { Recycle, Sprout, Truck, Droplets } from "lucide-react";
import { PageShell, Prose } from "@/components/veggie/PageShell";

export const Route = createFileRoute("/sustainability")({
  head: () =>
    seoHead({
      path: "/sustainability",
      title: "Sustainability — VeggieDoor",
      description:
        "How VeggieDoor cuts food miles, packaging waste and water use across our Jammu-region supply chain.",
    }),
  component: SustainabilityPage,
});

function SustainabilityPage() {
  return (
    <PageShell
      eyebrow="Commitments"
      title="Fresh with a smaller footprint"
      description="Sourcing locally isn't a marketing line — it's the shortest path between a healthy plate and a healthy planet."
    >
      <section className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
        {[
          { Icon: Truck, k: "< 60 km", v: "Average food miles" },
          { Icon: Recycle, k: "100%", v: "Recyclable packaging" },
          { Icon: Droplets, k: "-38%", v: "Water use via drip partners" },
          { Icon: Sprout, k: "0", v: "Cold-storage weeks" },
        ].map(({ Icon, k, v }) => (
          <div
            key={v}
            className="rounded-2xl border border-border/60 bg-card/60 p-6 text-center backdrop-blur"
          >
            <Icon className="mx-auto size-5 text-primary" />
            <div className="mt-3 font-serif text-3xl font-bold text-foreground">{k}</div>
            <div className="text-sm text-muted-foreground">{v}</div>
          </div>
        ))}
      </section>

      <Prose>
        <p>
          We measure what we ship. Every basket carries an estimated CO₂-per-order figure that we
          publish quarterly on this page. Our next goal is fully compostable inner packaging by end
          of 2026.
        </p>
        <p>
          If you'd like to see our sourcing playbook or supplier code of conduct, email{" "}
          <a
            className="text-primary hover:underline"
            href="mailto:brandpartnerships@veggiedoor.com"
          >
            brandpartnerships@veggiedoor.com
          </a>
          .
        </p>
      </Prose>
    </PageShell>
  );
}
