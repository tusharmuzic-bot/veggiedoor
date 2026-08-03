import { seoHead } from "@/lib/seo-head";
import { createFileRoute } from "@tanstack/react-router";
import { PageShell, Prose } from "@/components/veggie/PageShell";

export const Route = createFileRoute("/partner")({
  head: () =>
    seoHead({
      path: "/partner",
      title: "Partner With Us — VeggieDoor",
      description:
        "Sell your produce, distribute your brand, or list your kitchen essentials on VeggieDoor — supplier, brand and distribution partnerships.",
    }),
  component: () => (
    <PageShell
      eyebrow="Grow with us"
      title="Partner with VeggieDoor"
      description="Growers, kitchens and consumer brands — three ways to work with us."
    >
      <Prose>
        <h2 className="font-serif text-2xl font-bold text-foreground">Farmers & growers</h2>
        <p>
          Sell direct to Jammu households with next-morning pickup and transparent, market-linked
          pricing.
        </p>
        <h2 className="font-serif text-2xl font-bold text-foreground">Brands</h2>
        <p>
          List staples, condiments and kitchen essentials alongside our fresh catalogue. Weekly
          sell-through reports included.
        </p>
        <h2 className="font-serif text-2xl font-bold text-foreground">Distribution</h2>
        <p>Use our cold-chain fleet for last-mile in Jammu on a per-drop basis.</p>
        <p>
          Interested? Write to{" "}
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
  ),
});
