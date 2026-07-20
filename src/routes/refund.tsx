import { createFileRoute } from "@tanstack/react-router";
import { PageShell, Prose } from "@/components/veggie/PageShell";

export const Route = createFileRoute("/refund")({
  head: () => ({
    meta: [
      { title: "Refund Policy — VeggieDoor" },
      { name: "description", content: "Damaged, missing or off-spec produce is refunded or replaced within 24 hours — no return pickup needed." },
      { property: "og:title", content: "Refund Policy — VeggieDoor" },
      { property: "og:description", content: "How VeggieDoor handles refunds and replacements for fresh produce." },
    ],
  }),
  component: () => (
    <PageShell eyebrow="Legal" title="Refund Policy" description="Fresh produce is fragile. Here's how we make it right when we miss.">
      <Prose>
        <h2 className="font-serif text-2xl font-bold text-foreground">The 24-hour promise</h2>
        <p>If any item arrives damaged, missing or below our freshness standard, notify us within 24 hours of delivery. We refund or replace at our discretion — no return pickup required, no photos of packaging.</p>
        <h2 className="font-serif text-2xl font-bold text-foreground">How to raise a request</h2>
        <p>Reply to your order confirmation, use the "Report an issue" button in the order tracker, or email <a className="text-primary hover:underline" href="mailto:help@veggiedoor.com">help@veggiedoor.com</a> with your order ID.</p>
        <h2 className="font-serif text-2xl font-bold text-foreground">Refund timelines</h2>
        <ul className="list-disc pl-6 space-y-1">
          <li>UPI / wallet: within 2 hours</li>
          <li>Cards: 3–5 business days (per your bank)</li>
          <li>VeggieDoor credit: instant</li>
        </ul>
      </Prose>
    </PageShell>
  ),
});