import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/veggie/PageShell";

export const Route = createFileRoute("/faq")({
  head: () => ({
    meta: [
      { title: "FAQs — VeggieDoor" },
      { name: "description", content: "Answers to the most common questions about VeggieDoor's delivery, freshness, payments and account." },
      { property: "og:title", content: "FAQs — VeggieDoor" },
      { property: "og:description", content: "Common questions about VeggieDoor answered." },
      { property: "og:url", content: "https://www.veggiedoor.com/faq" },
    ],
    links: [{ rel: "canonical", href: "https://www.veggiedoor.com/faq" }],
  }),
  component: () => (
    <PageShell eyebrow="Answers" title="Frequently asked" description="Short answers to the questions we hear most.">
      <p className="text-muted-foreground">
        Our full FAQ, categorised by topic, lives in the{" "}
        <Link to="/help" className="text-primary hover:underline">Help Center</Link>.
      </p>
    </PageShell>
  ),
});