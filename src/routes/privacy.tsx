import { createFileRoute } from "@tanstack/react-router";
import { PageShell, Prose } from "@/components/veggie/PageShell";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — VeggieDoor" },
      { name: "description", content: "How VeggieDoor collects, uses and protects your personal information across our website, app and delivery service." },
      { property: "og:title", content: "Privacy Policy — VeggieDoor" },
      { property: "og:description", content: "How VeggieDoor collects, uses and protects your personal information." },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <PageShell eyebrow="Legal" title="Privacy Policy" description="Last updated 20 July 2026. This page explains what we collect, why we collect it, and the control you have over it.">
      <Prose>
        <p>
          VeggieDoor ("we", "us", "our") operates veggiedoor.com and the VeggieDoor mobile experience. This policy describes the personal
          information we handle when you browse, order or contact us, and applies to customers in Jammu and surrounding delivery areas.
        </p>

        <h2 className="font-serif text-2xl font-bold text-foreground">1. Information we collect</h2>
        <ul className="list-disc pl-6 space-y-2">
          <li><strong>Account:</strong> name, email, phone number and (optionally) date of birth for age-restricted items.</li>
          <li><strong>Orders:</strong> delivery address, order history, dietary preferences and payment metadata (we never store full card numbers).</li>
          <li><strong>Device & usage:</strong> IP address, browser type, pages visited, referring URLs and cookies to keep the site secure and fast.</li>
          <li><strong>Support:</strong> messages you send to help@veggiedoor.com or through the contact form.</li>
        </ul>

        <h2 className="font-serif text-2xl font-bold text-foreground">2. How we use it</h2>
        <p>We use this information to fulfil orders, provide customer support, run the AI nutrition assistant on product pages, improve our catalogue and comply with our legal obligations. We do not sell personal data.</p>

        <h2 className="font-serif text-2xl font-bold text-foreground">3. Sharing</h2>
        <p>We share limited information with vetted service providers: payment gateways, delivery partners, SMS/email providers and analytics tools — each bound by data-processing agreements.</p>

        <h2 className="font-serif text-2xl font-bold text-foreground">4. Security</h2>
        <p>Data is stored on encrypted infrastructure with least-privilege access. Passwords are hashed; payment traffic uses TLS. This is a shared responsibility — please keep your account credentials safe.</p>

        <h2 className="font-serif text-2xl font-bold text-foreground">5. Your rights</h2>
        <p>You can access, correct, export or delete your data at any time from your account, or by emailing <a className="text-primary hover:underline" href="mailto:help@veggiedoor.com">help@veggiedoor.com</a>. We respond within 30 days.</p>

        <h2 className="font-serif text-2xl font-bold text-foreground">6. Cookies</h2>
        <p>We use essential cookies for login and cart, and analytics cookies to understand usage. You can clear cookies from your browser at any time.</p>

        <h2 className="font-serif text-2xl font-bold text-foreground">7. Contact</h2>
        <p>Questions about this policy? Email <a className="text-primary hover:underline" href="mailto:help@veggiedoor.com">help@veggiedoor.com</a>.</p>

        <p className="text-xs text-muted-foreground">This page is maintained by VeggieDoor and describes current practices. It is not a certification and does not constitute legal advice.</p>
      </Prose>
    </PageShell>
  );
}