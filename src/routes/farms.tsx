import { createFileRoute } from "@tanstack/react-router";
import { MapPin, Leaf } from "lucide-react";
import { PageShell } from "@/components/veggie/PageShell";

export const Route = createFileRoute("/farms")({
  head: () => ({
    meta: [
      { title: "Our Farms — VeggieDoor" },
      { name: "description", content: "Meet the growers behind VeggieDoor — regional farms across the Jammu region supplying fresh, seasonal produce every morning." },
      { property: "og:title", content: "Our Farms — VeggieDoor" },
      { property: "og:description", content: "Meet the growers behind VeggieDoor across the Jammu region." },
    ],
  }),
  component: FarmsPage,
});

const farms = [
  { name: "Suchetgarh Greens", area: "Suchetgarh", focus: "Leafy greens, herbs" },
  { name: "Akhnoor Orchards", area: "Akhnoor", focus: "Stone fruits, citrus" },
  { name: "R.S. Pura Fields", area: "R.S. Pura", focus: "Basmati, seasonal veg" },
  { name: "Bishnah Roots", area: "Bishnah", focus: "Root crops, potatoes" },
  { name: "Nagrota Highland", area: "Nagrota", focus: "Cool-climate exotics" },
  { name: "Samba Organics", area: "Samba", focus: "Certified organic mixed veg" },
];

function FarmsPage() {
  return (
    <PageShell eyebrow="The network" title="Our farms" description="Six regions, forty growers, one promise — harvested this morning, cooked by you tonight.">
      <section className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
        {farms.map((f) => (
          <div key={f.name} className="rounded-2xl border border-border/60 bg-card/60 p-6 backdrop-blur transition hover:-translate-y-1 hover:shadow-[var(--shadow-soft)]">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <Leaf className="size-5" />
              </div>
              <div>
                <div className="font-serif text-lg font-bold text-foreground">{f.name}</div>
                <div className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="size-3" />{f.area}</div>
              </div>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">{f.focus}</p>
          </div>
        ))}
      </section>
    </PageShell>
  );
}