import { seoHead } from "@/lib/seo-head";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Mail,
  MessageSquare,
  Package,
  RefreshCcw,
  CreditCard,
  Truck,
  Leaf,
  ChevronDown,
} from "lucide-react";
import { useState } from "react";
import { PageShell } from "@/components/veggie/PageShell";

export const Route = createFileRoute("/help")({
  head: () =>
    seoHead({
      path: "/help",
      title: "Help Center — VeggieDoor",
      description:
        "Answers about orders, delivery, refunds and freshness — plus direct contact for the VeggieDoor support team.",
    }),
  component: HelpPage,
});

const topics = [
  {
    Icon: Package,
    title: "Orders",
    desc: "Placing, editing and cancelling orders before dispatch.",
  },
  { Icon: Truck, title: "Delivery", desc: "Same-day slots, scheduled windows and live tracking." },
  {
    Icon: RefreshCcw,
    title: "Returns & Refunds",
    desc: "Damaged, missing or off-spec items — resolved same day.",
  },
  { Icon: CreditCard, title: "Payments", desc: "UPI, cards, wallets and refund timelines." },
  {
    Icon: Leaf,
    title: "Freshness Guarantee",
    desc: "Our farm-to-door standard and what to do if we miss it.",
  },
  {
    Icon: MessageSquare,
    title: "Account & Privacy",
    desc: "Login, address book and managing your data.",
  },
];

const faqs = [
  {
    q: "What are your delivery timings?",
    a: "Same-day delivery is available for orders placed before 6 PM across Jammu. Scheduled slots run 7 AM to 9 PM daily.",
  },
  {
    q: "Do you deliver on Sundays and public holidays?",
    a: "Yes. Our farms and hubs operate 7 days a week, including most public holidays.",
  },
  {
    q: "What if my vegetables aren't fresh?",
    a: "Reply to your order confirmation or email help@veggiedoor.com within 24 hours with a photo. We'll refund or replace — no return pickup needed.",
  },
  {
    q: "Can I schedule recurring orders?",
    a: "Yes — every product page has a 'weekly basket' option. You can pause or edit anytime from your account.",
  },
  {
    q: "How do I become a brand partner?",
    a: "Write to brandpartnerships@veggiedoor.com with your catalogue and city. Our team responds within 2 business days.",
  },
];

function HelpPage() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <PageShell
      eyebrow="Support"
      title="How can we help?"
      description="Answers, guides and a real human at the other end of the email."
    >
      <section className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
        {topics.map(({ Icon, title, desc }) => (
          <div
            key={title}
            className="group rounded-2xl border border-border/60 bg-card/60 p-6 backdrop-blur transition hover:-translate-y-1 hover:shadow-[var(--shadow-soft)]"
          >
            <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <Icon className="size-5" />
            </div>
            <h3 className="mt-4 font-serif text-xl font-bold text-foreground">{title}</h3>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{desc}</p>
          </div>
        ))}
      </section>

      <section className="rounded-3xl border border-border/60 bg-card/60 p-8 md:p-10 backdrop-blur">
        <h2 className="font-serif text-3xl font-bold text-foreground">Frequently asked</h2>
        <div className="mt-6 divide-y divide-border/60">
          {faqs.map((f, i) => {
            const isOpen = open === i;
            return (
              <button
                key={f.q}
                type="button"
                onClick={() => setOpen(isOpen ? null : i)}
                className="w-full text-left py-5 flex items-start justify-between gap-4"
                aria-expanded={isOpen}
              >
                <div className="flex-1">
                  <div className="font-semibold text-foreground">{f.q}</div>
                  {isOpen && (
                    <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{f.a}</p>
                  )}
                </div>
                <ChevronDown
                  className={`size-5 shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`}
                />
              </button>
            );
          })}
        </div>
      </section>

      <section className="rounded-3xl border border-border/60 bg-gradient-to-br from-primary/10 via-card/60 to-accent-warm/10 p-8 md:p-10">
        <div className="flex flex-col md:flex-row md:items-center gap-6 justify-between">
          <div>
            <h2 className="font-serif text-3xl font-bold text-foreground">Still need help?</h2>
            <p className="mt-2 text-muted-foreground">
              Our support team replies within 2 hours, 7 AM to 10 PM IST.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href="mailto:help@veggiedoor.com"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <Mail className="size-4" /> help@veggiedoor.com
            </a>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/60 px-5 py-3 text-sm font-semibold text-foreground hover:bg-accent transition-colors"
            >
              Contact form
            </Link>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
