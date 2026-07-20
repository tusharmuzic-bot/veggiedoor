import { createFileRoute } from "@tanstack/react-router";
import { PageShell, Prose } from "@/components/veggie/PageShell";

export const Route = createFileRoute("/press")({
  head: () => ({
    meta: [
      { title: "Press & Media — VeggieDoor" },
      { name: "description", content: "Press kit, brand assets and media enquiries for VeggieDoor." },
      { property: "og:title", content: "Press & Media — VeggieDoor" },
      { property: "og:description", content: "Press kit and media enquiries for VeggieDoor." },
    ],
  }),
  component: () => (
    <PageShell eyebrow="Press" title="Press & Media" description="Assets, quotes and a real person on the other end of the email.">
      <Prose>
        <p>For interviews, quotes, imagery or investor briefings, contact <a className="text-primary hover:underline" href="mailto:brandpartnerships@veggiedoor.com">brandpartnerships@veggiedoor.com</a>. We respond within 1 business day.</p>
        <p>Brand assets (logos, colour palette, product photography) are available on request.</p>
      </Prose>
    </PageShell>
  ),
});