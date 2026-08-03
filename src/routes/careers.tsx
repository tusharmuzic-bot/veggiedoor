import { createFileRoute } from "@tanstack/react-router";
import { Briefcase, MapPin, Heart, Zap, Users, Leaf } from "lucide-react";
import { PageShell } from "@/components/veggie/PageShell";

const ROLES = [
  {
    title: "Senior Product Engineer",
    team: "Engineering",
    type: "Full-time",
    location: "Jammu / Remote",
  },
  { title: "Operations Lead", team: "Operations", type: "Full-time", location: "Jammu" },
  { title: "Farm Sourcing Manager", team: "Supply", type: "Full-time", location: "Jammu" },
  { title: "Product Designer", team: "Design", type: "Full-time", location: "Remote (IST)" },
  { title: "Delivery Partner (Rider)", team: "Fleet", type: "Full-time", location: "Jammu" },
  { title: "Customer Happiness", team: "Support", type: "Full-time", location: "Jammu" },
];

export const Route = createFileRoute("/careers")({
  head: () => ({
    meta: [
      { title: "Careers — VeggieDoor" },
      {
        name: "description",
        content:
          "Join VeggieDoor and help modernise farm-to-home delivery across Jammu. Open roles in engineering, operations, design and supply.",
      },
      { property: "og:title", content: "Careers — VeggieDoor" },
      {
        property: "og:description",
        content:
          "Help modernise farm-to-home delivery across Jammu. Open roles across engineering, ops and design.",
      },
      { property: "og:url", content: "https://www.veggiedoor.com/careers" },
    ],
    links: [{ rel: "canonical", href: "https://www.veggiedoor.com/careers" }],
    scripts: ROLES.map((r) => ({
      type: "application/ld+json",
      children: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "JobPosting",
        title: r.title,
        description: `${r.title} — ${r.team} team at VeggieDoor. ${r.type} role based in ${r.location}.`,
        employmentType: r.type === "Full-time" ? "FULL_TIME" : "OTHER",
        datePosted: "2026-01-01",
        hiringOrganization: {
          "@type": "Organization",
          name: "VeggieDoor",
          sameAs: "https://www.veggiedoor.com",
        },
        jobLocation: {
          "@type": "Place",
          address: {
            "@type": "PostalAddress",
            addressLocality: "Jammu",
            addressRegion: "JK",
            addressCountry: "IN",
          },
        },
        applicantLocationRequirements: r.location.toLowerCase().includes("remote")
          ? { "@type": "Country", name: "India" }
          : undefined,
        jobLocationType: r.location.toLowerCase().includes("remote") ? "TELECOMMUTE" : undefined,
        directApply: false,
      }),
    })),
  }),
  component: CareersPage,
});

const roles = ROLES;

const perks = [
  { Icon: Heart, title: "Full health cover", desc: "Family floater + mental-wellness stipend." },
  { Icon: Zap, title: "Fast decisions", desc: "Small teams, short docs, weekly ship." },
  { Icon: Users, title: "Learning budget", desc: "₹40k/year for books, courses and conferences." },
  {
    Icon: Leaf,
    title: "Fresh produce every week",
    desc: "A weekly VeggieDoor basket on the house.",
  },
];

function CareersPage() {
  return (
    <PageShell
      eyebrow="We're hiring"
      title="Build the future of fresh"
      description="A small, senior team rethinking how a city eats — from farm to door in under 90 minutes."
    >
      <section className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
        {perks.map(({ Icon, title, desc }) => (
          <div
            key={title}
            className="rounded-2xl border border-border/60 bg-card/60 p-6 backdrop-blur"
          >
            <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <Icon className="size-5" />
            </div>
            <div className="mt-4 font-serif text-lg font-bold text-foreground">{title}</div>
            <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{desc}</p>
          </div>
        ))}
      </section>

      <section className="rounded-3xl border border-border/60 bg-card/60 backdrop-blur p-8 md:p-10">
        <div className="flex items-center gap-3">
          <Briefcase className="size-5 text-primary" />
          <h2 className="font-serif text-3xl font-bold text-foreground">Open roles</h2>
        </div>
        <div className="mt-6 divide-y divide-border/60">
          {roles.map((r) => (
            <div
              key={r.title}
              className="py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <div>
                <div className="font-semibold text-foreground">{r.title}</div>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span className="rounded-full bg-primary/10 text-primary px-2 py-0.5 font-semibold">
                    {r.team}
                  </span>
                  <span>{r.type}</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3" />
                    {r.location}
                  </span>
                </div>
              </div>
              <a
                href={`mailto:help@veggiedoor.com?subject=Application — ${encodeURIComponent(r.title)}`}
                className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary hover:text-primary-foreground transition-colors"
              >
                Apply
              </a>
            </div>
          ))}
        </div>

        <p className="mt-6 text-sm text-muted-foreground">
          Don't see a fit? Write to{" "}
          <a className="text-primary hover:underline" href="mailto:help@veggiedoor.com">
            help@veggiedoor.com
          </a>{" "}
          with a note and portfolio — we always meet exceptional people.
        </p>
      </section>
    </PageShell>
  );
}
