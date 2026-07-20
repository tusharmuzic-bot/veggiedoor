import { createFileRoute } from "@tanstack/react-router";
import { PageShell, Prose } from "@/components/veggie/PageShell";

export const Route = createFileRoute("/shipping")({
  head: () => ({
    meta: [
      { title: "Shipping Policy — VeggieDoor" },
      { name: "description", content: "Same-day cold-chain delivery across Jammu with scheduled slots, delivery windows and free-shipping threshold." },
      { property: "og:title", content: "Shipping Policy — VeggieDoor" },
      { property: "og:description", content: "How VeggieDoor delivers fresh produce across Jammu." },
    ],
  }),
  component: () => (
    <PageShell eyebrow="Legal" title="Shipping Policy" description="Cold-chain delivery from our Jammu hub to your door.">
      <Prose>
        <h2 className="font-serif text-2xl font-bold text-foreground">Delivery windows</h2>
        <p>Same-day for orders placed before 6 PM in served areas. Scheduled slots run 7 AM to 9 PM, 7 days a week.</p>
        <h2 className="font-serif text-2xl font-bold text-foreground">Fees</h2>
        <p>₹29 delivery fee below ₹399. Free delivery on orders ₹399 and above. Instant (60-min) slots carry an ₹49 priority fee.</p>
        <h2 className="font-serif text-2xl font-bold text-foreground">Coverage</h2>
        <p>See the live coverage map on our <a className="text-primary hover:underline" href="/delivery-areas">Delivery Areas</a> page.</p>
        <h2 className="font-serif text-2xl font-bold text-foreground">Missed deliveries</h2>
        <p>If we can't reach anyone at the address, we retry once within 90 minutes. After the second attempt the order is refunded minus a small perishables handling fee.</p>
      </Prose>
    </PageShell>
  ),
});