import { createFileRoute } from "@tanstack/react-router";
import { Mail, MapPin, Phone, Send } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { fallback, zodValidator } from "@tanstack/zod-adapter";
import { toast } from "sonner";
import { PageShell } from "@/components/veggie/PageShell";
import { supabase } from "@/integrations/supabase/client";
import { useSiteSettings } from "@/lib/use-site-bundle";

export const Route = createFileRoute("/contact")({
  validateSearch: zodValidator(
    z.object({
      subject: fallback(z.string(), "").default(""),
      message: fallback(z.string(), "").default(""),
    }),
  ),
  head: () => ({
    meta: [
      { title: "Contact — VeggieDoor" },
      {
        name: "description",
        content:
          "Reach the VeggieDoor team for support, brand partnerships or press queries — response within 2 hours, 7 AM to 10 PM IST.",
      },
      { property: "og:title", content: "Contact — VeggieDoor" },
      {
        property: "og:description",
        content: "Reach the VeggieDoor team for support, partnerships or press queries.",
      },
      { property: "og:url", content: "https://www.veggiedoor.com/contact" },
    ],
    links: [{ rel: "canonical", href: "https://www.veggiedoor.com/contact" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "LocalBusiness",
          name: "VeggieDoor",
          url: "https://www.veggiedoor.com",
          email: "help@veggiedoor.com",
          telephone: "+91 191 000 0000",
          address: {
            "@type": "PostalAddress",
            streetAddress: "Gandhi Nagar",
            addressLocality: "Jammu",
            postalCode: "180004",
            addressRegion: "JK",
            addressCountry: "IN",
          },
          openingHoursSpecification: [
            {
              "@type": "OpeningHoursSpecification",
              dayOfWeek: [
                "Monday",
                "Tuesday",
                "Wednesday",
                "Thursday",
                "Friday",
                "Saturday",
                "Sunday",
              ],
              opens: "07:00",
              closes: "22:00",
            },
          ],
        }),
      },
    ],
  }),
  component: ContactPage,
});

function ContactPage() {
  const [sending, setSending] = useState(false);
  const { subject: prefillSubject, message: prefillMessage } = Route.useSearch();
  const settings = useSiteSettings();
  const brand = settings.brand_name || "VeggieDoor";
  const supportEmail = settings.support_email || "help@veggiedoor.com";
  const partnershipsEmail = settings.partnerships_email || "brandpartnerships@veggiedoor.com";
  const supportPhone = settings.support_phone || "+91 191 000 0000";
  const phoneHref = `tel:${supportPhone.replace(/\s+/g, "")}`;
  const address = settings.address || "Gandhi Nagar, Jammu 180004\nJammu & Kashmir, India";
  const businessHours = settings.business_hours || "7 AM – 10 PM IST, all days";
  const mapsUrl =
    settings.google_maps_url ||
    "https://www.google.com/maps?q=Gandhi%20Nagar,%20Jammu&z=13&output=embed";
  const subjectOptions = [
    "Order support",
    "Brand partnership",
    "Delivery area request",
    "Careers",
    "Press",
    "Other",
  ];
  const matchedSubject = subjectOptions.find(
    (o) => o.toLowerCase() === prefillSubject.toLowerCase(),
  );
  const defaultSubject = matchedSubject ?? (prefillSubject ? "Order support" : "Order support");

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSending(true);
    const form = e.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const subject = String(data.get("subject") ?? "General enquiry").trim();
    const message = String(data.get("message") ?? "").trim();

    const kind =
      subject.toLowerCase().includes("partner") || subject.toLowerCase().includes("press")
        ? "partnership"
        : "contact";
    const { error } = await supabase
      .from("contact_messages" as never)
      .insert({ kind, name, email, subject, message } as never);
    setSending(false);
    if (error) {
      toast.error("Could not send — try again");
      return;
    }
    toast.success("Message sent — we'll respond within 2 hours");
    form.reset();
  };

  return (
    <PageShell
      eyebrow="Get in touch"
      title="Talk to us"
      description="Support, feedback, partnerships or press — pick the channel that suits you."
    >
      <section className="grid gap-6 md:grid-cols-3">
        {[
          {
            Icon: Mail,
            title: "Customer support",
            value: supportEmail,
            href: `mailto:${supportEmail}`,
          },
          {
            Icon: Mail,
            title: "Brand partnerships",
            value: partnershipsEmail,
            href: `mailto:${partnershipsEmail}`,
          },
          { Icon: Phone, title: "Call us", value: supportPhone, href: phoneHref },
        ].map(({ Icon, title, value, href }) => (
          <a
            key={title}
            href={href}
            className="rounded-2xl border border-border/60 bg-card/60 p-6 backdrop-blur transition hover:-translate-y-1 hover:shadow-[var(--shadow-soft)]"
          >
            <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <Icon className="size-5" />
            </div>
            <div className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              {title}
            </div>
            <div className="mt-1 font-semibold text-foreground break-words">{value}</div>
          </a>
        ))}
      </section>

      <section className="grid gap-6 md:grid-cols-5">
        <form
          key={prefillMessage.slice(0, 32)}
          onSubmit={onSubmit}
          className="md:col-span-3 rounded-3xl border border-border/60 bg-card/60 p-8 backdrop-blur space-y-5"
        >
          <h2 className="font-serif text-2xl font-bold text-foreground">Send a message</h2>
          {prefillMessage && (
            <p className="rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-xs text-primary">
              Your message has been pre-filled from your inbox — review and send.
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm">
              <span className="text-muted-foreground">Name</span>
              <input
                required
                name="name"
                className="mt-1 w-full rounded-xl border border-border/70 bg-background px-3 py-2.5 outline-none focus:ring-2 focus:ring-primary/50"
              />
            </label>
            <label className="text-sm">
              <span className="text-muted-foreground">Email</span>
              <input
                required
                type="email"
                name="email"
                className="mt-1 w-full rounded-xl border border-border/70 bg-background px-3 py-2.5 outline-none focus:ring-2 focus:ring-primary/50"
              />
            </label>
          </div>
          <label className="block text-sm">
            <span className="text-muted-foreground">Subject</span>
            <select
              name="subject"
              defaultValue={defaultSubject}
              className="mt-1 w-full rounded-xl border border-border/70 bg-background px-3 py-2.5 outline-none focus:ring-2 focus:ring-primary/50"
            >
              {subjectOptions.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="text-muted-foreground">Message</span>
            <textarea
              required
              name="message"
              rows={8}
              defaultValue={prefillMessage}
              className="mt-1 w-full rounded-xl border border-border/70 bg-background px-3 py-2.5 outline-none focus:ring-2 focus:ring-primary/50"
            />
          </label>
          <button
            disabled={sending}
            type="submit"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60 transition-colors"
          >
            <Send className="size-4" /> {sending ? "Sending…" : "Send message"}
          </button>
        </form>

        <aside className="md:col-span-2 rounded-3xl border border-border/60 bg-card/60 backdrop-blur overflow-hidden">
          <iframe
            title={`${brand} office`}
            src={mapsUrl}
            className="w-full h-56 border-0"
            loading="lazy"
          />
          <div className="p-6 space-y-3 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="size-4 mt-0.5 text-primary" />
              <span className="text-foreground/80 whitespace-pre-line">
                {brand} HQ{"\n"}
                {address}
              </span>
            </div>
            <div className="text-xs text-muted-foreground pt-3 border-t border-border/50">
              Support hours: {businessHours}
            </div>
          </div>
        </aside>
      </section>
    </PageShell>
  );
}
