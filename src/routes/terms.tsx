import { createFileRoute } from "@tanstack/react-router";
import { PageShell, Prose } from "@/components/veggie/PageShell";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — VeggieDoor" },
      { name: "description", content: "The terms that govern your use of VeggieDoor's website, mobile app and delivery service." },
      { property: "og:title", content: "Terms of Service — VeggieDoor" },
      { property: "og:description", content: "The terms that govern your use of VeggieDoor's website and services." },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <PageShell eyebrow="Legal" title="Terms of Service" description="Last updated 20 July 2026. By using VeggieDoor you agree to these terms.">
      <Prose>
        <h2 className="font-serif text-2xl font-bold text-foreground">1. About</h2>
        <p>VeggieDoor is a farm-to-home vegetable, fruit and grocery delivery service operating in Jammu and nearby areas. These terms are between you and VeggieDoor.</p>

        <h2 className="font-serif text-2xl font-bold text-foreground">2. Accounts</h2>
        <p>You must provide accurate information and keep your credentials secure. You're responsible for activity under your account.</p>

        <h2 className="font-serif text-2xl font-bold text-foreground">3. Orders & pricing</h2>
        <p>All prices are in INR and inclusive of applicable taxes unless stated. Weights are approximate for produce sold by piece. We reserve the right to substitute an out-of-stock item with a comparable one, or refund you fully.</p>

        <h2 className="font-serif text-2xl font-bold text-foreground">4. Delivery</h2>
        <p>Delivery windows shown at checkout are estimates. Someone at the delivery address must be available to receive perishables; if we can't reach anyone after two attempts, the order may be cancelled with a partial refund.</p>

        <h2 className="font-serif text-2xl font-bold text-foreground">5. Returns & refunds</h2>
        <p>Because we sell fresh produce, we don't take pickup returns. If any item is damaged, missing or off-spec, notify us within 24 hours at <a className="text-primary hover:underline" href="mailto:help@veggiedoor.com">help@veggiedoor.com</a> and we'll refund or replace at our discretion.</p>

        <h2 className="font-serif text-2xl font-bold text-foreground">6. Acceptable use</h2>
        <p>No fraudulent orders, reselling, scraping, spamming or interfering with the service. We may suspend accounts that abuse the platform.</p>

        <h2 className="font-serif text-2xl font-bold text-foreground">7. AI nutrition assistant</h2>
        <p>The nutrition assistant is informational only and is not medical advice. Consult a qualified professional for dietary decisions related to health conditions.</p>

        <h2 className="font-serif text-2xl font-bold text-foreground">8. Liability</h2>
        <p>To the extent permitted by law, our liability is limited to the value of the affected order. We are not liable for indirect or consequential losses.</p>

        <h2 className="font-serif text-2xl font-bold text-foreground">9. Changes</h2>
        <p>We may update these terms; material changes will be notified via email or an in-app banner.</p>

        <h2 className="font-serif text-2xl font-bold text-foreground">10. Governing law</h2>
        <p>These terms are governed by the laws of India, with exclusive jurisdiction of the courts at Jammu.</p>
      </Prose>
    </PageShell>
  );
}