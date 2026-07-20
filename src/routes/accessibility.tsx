import { createFileRoute } from "@tanstack/react-router";
import { PageShell, Prose } from "@/components/veggie/PageShell";

export const Route = createFileRoute("/accessibility")({
  head: () => ({
    meta: [
      { title: "Accessibility — VeggieDoor" },
      { name: "description", content: "Our commitment to WCAG 2.2 AA — keyboard navigation, screen-reader labels, colour contrast and reduced motion." },
      { property: "og:title", content: "Accessibility — VeggieDoor" },
      { property: "og:description", content: "Our commitment to WCAG 2.2 AA across VeggieDoor." },
    ],
  }),
  component: () => (
    <PageShell eyebrow="Commitment" title="Accessibility" description="A grocery run should not require a mouse or perfect vision.">
      <Prose>
        <p>We target WCAG 2.2 AA across the site — semantic HTML, visible focus rings, keyboard traps eliminated, aria-live regions for cart updates, colour contrast ≥ 4.5:1, and honouring <code>prefers-reduced-motion</code>.</p>
        <p>Found an accessibility issue? Email <a className="text-primary hover:underline" href="mailto:help@veggiedoor.com">help@veggiedoor.com</a> with "A11y" in the subject and we'll respond within 3 business days.</p>
      </Prose>
    </PageShell>
  ),
});