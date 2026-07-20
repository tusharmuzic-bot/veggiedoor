import { createFileRoute } from "@tanstack/react-router";
import { Mail, MapPin, Phone, Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PageShell } from "@/components/veggie/PageShell";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — VeggieDoor" },
      { name: "description", content: "Reach the VeggieDoor team for support, brand partnerships or press queries — response within 2 hours, 7 AM to 10 PM IST." },
      { property: "og:title", content: "Contact — VeggieDoor" },
      { property: "og:description", content: "Reach the VeggieDoor team for support, partnerships or press queries." },
    ],
  }),
  component: ContactPage,
});

function ContactPage() {
  const [sending, setSending] = useState(false);

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSending(true);
    const form = e.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const subject = String(data.get("subject") ?? "General enquiry").trim();
    const message = String(data.get("message") ?? "").trim();

    const routing: Record<string, string> = {
      "Brand partnership": "brandpartnerships@veggiedoor.com",
      "Press": "brandpartnerships@veggiedoor.com",
    };
    const to = routing[subject] ?? "help@veggiedoor.com";

    const body = `Hi VeggieDoor team,%0D%0A%0D%0A${encodeURIComponent(message)}%0D%0A%0D%0A—%0D%0AFrom: ${encodeURIComponent(name)} <${encodeURIComponent(email)}>`;
    const url = `mailto:${to}?subject=${encodeURIComponent(`[${subject}] ${name || "New enquiry"}`)}&body=${body}`;

    // Open the user's mail client with the pre-filled draft.
    window.location.href = url;

    setTimeout(() => {
      setSending(false);
      toast.success(`Opening your mail app to ${to}`);
      form.reset();
    }, 400);
  };

  return (
    <PageShell eyebrow="Get in touch" title="Talk to us" description="Support, feedback, partnerships or press — pick the channel that suits you.">
      <section className="grid gap-6 md:grid-cols-3">
        {[
          { Icon: Mail, title: "Customer support", value: "help@veggiedoor.com", href: "mailto:help@veggiedoor.com" },
          { Icon: Mail, title: "Brand partnerships", value: "brandpartnerships@veggiedoor.com", href: "mailto:brandpartnerships@veggiedoor.com" },
          { Icon: Phone, title: "Call us", value: "+91 191 000 0000", href: "tel:+911910000000" },
        ].map(({ Icon, title, value, href }) => (
          <a key={title} href={href} className="rounded-2xl border border-border/60 bg-card/60 p-6 backdrop-blur transition hover:-translate-y-1 hover:shadow-[var(--shadow-soft)]">
            <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <Icon className="size-5" />
            </div>
            <div className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">{title}</div>
            <div className="mt-1 font-semibold text-foreground break-words">{value}</div>
          </a>
        ))}
      </section>

      <section className="grid gap-6 md:grid-cols-5">
        <form onSubmit={onSubmit} className="md:col-span-3 rounded-3xl border border-border/60 bg-card/60 p-8 backdrop-blur space-y-5">
          <h2 className="font-serif text-2xl font-bold text-foreground">Send a message</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm">
              <span className="text-muted-foreground">Name</span>
              <input required name="name" className="mt-1 w-full rounded-xl border border-border/70 bg-background px-3 py-2.5 outline-none focus:ring-2 focus:ring-primary/50" />
            </label>
            <label className="text-sm">
              <span className="text-muted-foreground">Email</span>
              <input required type="email" name="email" className="mt-1 w-full rounded-xl border border-border/70 bg-background px-3 py-2.5 outline-none focus:ring-2 focus:ring-primary/50" />
            </label>
          </div>
          <label className="block text-sm">
            <span className="text-muted-foreground">Subject</span>
            <select name="subject" className="mt-1 w-full rounded-xl border border-border/70 bg-background px-3 py-2.5 outline-none focus:ring-2 focus:ring-primary/50">
              <option>Order support</option>
              <option>Brand partnership</option>
              <option>Delivery area request</option>
              <option>Careers</option>
              <option>Press</option>
              <option>Other</option>
            </select>
          </label>
          <label className="block text-sm">
            <span className="text-muted-foreground">Message</span>
            <textarea required name="message" rows={5} className="mt-1 w-full rounded-xl border border-border/70 bg-background px-3 py-2.5 outline-none focus:ring-2 focus:ring-primary/50" />
          </label>
          <button disabled={sending} type="submit" className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60 transition-colors">
            <Send className="size-4" /> {sending ? "Sending…" : "Send message"}
          </button>
        </form>

        <aside className="md:col-span-2 rounded-3xl border border-border/60 bg-card/60 backdrop-blur overflow-hidden">
          <iframe
            title="VeggieDoor office — Jammu"
            src="https://www.google.com/maps?q=Gandhi%20Nagar,%20Jammu&z=13&output=embed"
            className="w-full h-56 border-0"
            loading="lazy"
          />
          <div className="p-6 space-y-3 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="size-4 mt-0.5 text-primary" />
              <span className="text-foreground/80">VeggieDoor HQ<br />Gandhi Nagar, Jammu 180004<br />Jammu & Kashmir, India</span>
            </div>
            <div className="text-xs text-muted-foreground pt-3 border-t border-border/50">
              Support hours: 7 AM – 10 PM IST, all days
            </div>
          </div>
        </aside>
      </section>
    </PageShell>
  );
}