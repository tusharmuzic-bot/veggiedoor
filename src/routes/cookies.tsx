import { createFileRoute } from "@tanstack/react-router";
import { PageShell, Prose } from "@/components/veggie/PageShell";

export const Route = createFileRoute("/cookies")({
  head: () => ({
    meta: [
      { title: "Cookie Policy — VeggieDoor" },
      { name: "description", content: "The cookies VeggieDoor uses to keep you signed in, remember your cart, and understand site usage." },
      { property: "og:title", content: "Cookie Policy — VeggieDoor" },
      { property: "og:description", content: "Cookies used across VeggieDoor and how to control them." },
    ],
  }),
  component: () => (
    <PageShell eyebrow="Legal" title="Cookie Policy" description="Small files, clearly explained.">
      <Prose>
        <p>We use essential cookies (login, cart), preference cookies (theme, saved address), and analytics cookies (page views, performance). We do not use third-party advertising cookies.</p>
        <p>You can clear cookies from your browser at any time. Signing out removes the auth session cookie.</p>
      </Prose>
    </PageShell>
  ),
});