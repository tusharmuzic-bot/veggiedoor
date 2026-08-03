import { createFileRoute, Link } from "@tanstack/react-router";
import { seoHead, breadcrumbLd } from "@/lib/seo-head";
import { PageShell } from "@/components/veggie/PageShell";

export const Route = createFileRoute("/faq")({
  head: () => ({
    ...seoHead({
      path: "/faq",
      title: "FAQs — VeggieDoor",
      description:
        "Answers to the most common questions about VeggieDoor's delivery, freshness, payments and account.",
    }),
    scripts: [
      breadcrumbLd([
        { name: "Home", path: "/" },
        { name: "FAQs", path: "/faq" },
      ]),
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: [
            {
              "@type": "Question",
              name: "How fast is VeggieDoor delivery?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "Instant orders arrive in as little as 60 minutes across our Jammu coverage area, and scheduled orders arrive in your chosen slot.",
              },
            },
            {
              "@type": "Question",
              name: "How fresh is the produce?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "Produce is harvested at first light from partner farms, cold-chained in insulated crates and delivered the same day.",
              },
            },
            {
              "@type": "Question",
              name: "What if I am not happy with an item?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "Report the item from your order page within 24 hours and we refund or replace it on the next delivery.",
              },
            },
            {
              "@type": "Question",
              name: "Which payment methods can I use?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "We accept UPI, cards, netbanking and cash on delivery in supported areas.",
              },
            },
          ],
        }),
      },
    ],
  }),
  component: () => (
    <PageShell
      eyebrow="Answers"
      title="Frequently asked"
      description="Short answers to the questions we hear most."
    >
      <p className="text-muted-foreground">
        Our full FAQ, categorised by topic, lives in the{" "}
        <Link to="/help" className="text-primary hover:underline">
          Help Center
        </Link>
        .
      </p>
    </PageShell>
  ),
});
