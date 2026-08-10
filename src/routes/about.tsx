import { seoHead, breadcrumbLd } from "@/lib/seo-head";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Leaf, Truck, Users, Sparkles } from "lucide-react";
import { PageShell } from "@/components/veggie/PageShell";

export const Route = createFileRoute("/about")({
  head: () => ({
    ...seoHead({
      path: "/about",
      title: "About — VeggieDoor",
      description:
        "VeggieDoor is a Jammu-born, farm-to-home delivery service pairing regional growers with a modern, AI-guided kitchen.",
    }),
    scripts: [
      breadcrumbLd([
        { name: "Home", path: "/" },
        { name: "About", path: "/about" },
      ]),
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <PageShell
      eyebrow="Our story"
      title="About VeggieDoor and Our Farm-to-Home Mission"
      description="Started in a Jammu farmhouse in 2024, VeggieDoor pairs a network of regional growers with a modern, AI-guided kitchen for every home."
    >
      <section className="rounded-3xl border border-border/60 bg-card/60 backdrop-blur p-8 md:p-12 space-y-4 text-[15px] leading-relaxed text-foreground/85">
        <p>
          We grew up watching mothers in Jammu bargain hard at the mandi at 6 AM to bring home
          something fresh. Somewhere along the way, "grocery delivery" became a race for the
          cheapest carrot — and the carrot suffered. VeggieDoor is our answer.
        </p>
        <p>
          We partner directly with 40+ farms across the Jammu region, harvest at first light,
          cold-chain in insulated crates, and hand it to you the same day. No middlemen, no week-old
          cold storage, no surprises.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
        {[
          { Icon: Leaf, k: "40+", v: "Partner farms" },
          { Icon: Truck, k: "60 min", v: "Fastest delivery" },
          { Icon: Users, k: "12k+", v: "Happy households" },
          { Icon: Sparkles, k: "AI-guided", v: "Nutrition per basket" },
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

      <section className="rounded-3xl border border-border/60 bg-gradient-to-br from-primary/10 via-card/60 to-accent-warm/10 p-8 md:p-10 text-center">
        <h2 className="font-serif text-3xl font-bold text-foreground">Come see how we do it</h2>
        <p className="mt-2 text-muted-foreground max-w-xl mx-auto">
          Tour our farm network, meet the growers, or read our sustainability commitments.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/farms"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Our farms
          </Link>
          <Link
            to="/sustainability"
            className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/60 px-5 py-3 text-sm font-semibold text-foreground hover:bg-accent transition-colors"
          >
            Sustainability
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
