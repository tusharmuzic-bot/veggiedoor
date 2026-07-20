import { createFileRoute, Link } from "@tanstack/react-router";
import { MapPin, Clock, Truck, Search, CheckCircle2, XCircle, X } from "lucide-react";
import { useMemo, useState } from "react";
import { PageShell } from "@/components/veggie/PageShell";

export const Route = createFileRoute("/delivery-areas")({
  head: () => ({
    meta: [
      { title: "Delivery Areas — VeggieDoor" },
      { name: "description", content: "Same-day farm-fresh delivery across Jammu — Gandhi Nagar, Trikuta Nagar, Channi Himmat, Bahu Fort, Talab Tillo and more. Check your pincode." },
      { property: "og:title", content: "Delivery Areas — VeggieDoor" },
      { property: "og:description", content: "Same-day farm-fresh delivery across Jammu — check your pincode and see our coverage map." },
    ],
  }),
  component: DeliveryAreasPage,
});

type Area = { name: string; pincode: string; window: string };

const AREAS: Area[] = [
  { name: "Gandhi Nagar", pincode: "180004", window: "60–90 min" },
  { name: "Trikuta Nagar", pincode: "180012", window: "60–90 min" },
  { name: "Channi Himmat", pincode: "180015", window: "90–120 min" },
  { name: "Bahu Fort", pincode: "180006", window: "90–120 min" },
  { name: "Talab Tillo", pincode: "180002", window: "60–90 min" },
  { name: "Rehari Colony", pincode: "180005", window: "60–90 min" },
  { name: "Janipur", pincode: "180007", window: "90–120 min" },
  { name: "Bakshi Nagar", pincode: "180001", window: "60–90 min" },
  { name: "Sainik Colony", pincode: "180011", window: "90–120 min" },
  { name: "Nanak Nagar", pincode: "180004", window: "60–90 min" },
  { name: "Digiana", pincode: "180010", window: "120 min" },
  { name: "Greater Kailash", pincode: "180011", window: "90 min" },
  { name: "Roop Nagar", pincode: "180013", window: "90 min" },
  { name: "Sarwal", pincode: "180005", window: "60–90 min" },
  { name: "Shastri Nagar", pincode: "180004", window: "60–90 min" },
  { name: "Paloura", pincode: "181121", window: "120 min" },
  { name: "Miran Sahib", pincode: "181101", window: "120–150 min" },
  { name: "R.S. Pura", pincode: "181102", window: "150 min" },
  { name: "Bishnah", pincode: "181132", window: "150 min" },
  { name: "Akhnoor", pincode: "181201", window: "180 min" },
  { name: "Nagrota", pincode: "181221", window: "120 min" },
  { name: "Samba", pincode: "184121", window: "180 min" },
];

function DeliveryAreasPage() {
  const [q, setQ] = useState("");
  const [pins, setPins] = useState<string[]>([]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return AREAS;
    return AREAS.filter((a) => a.name.toLowerCase().includes(needle) || a.pincode.includes(needle));
  }, [q]);

  function addPins(raw: string) {
    const found = Array.from(new Set(raw.match(/\d{6}/g) ?? []));
    if (found.length === 0) return;
    setPins((prev) => Array.from(new Set([...prev, ...found])).slice(0, 10));
  }

  function handleCheck() {
    addPins(q);
    setQ("");
  }

  const checked = useMemo(
    () =>
      pins.map((p) => {
        const match = AREAS.find((a) => a.pincode === p);
        return { pincode: p, match };
      }),
    [pins],
  );

  const mapQuery = useMemo(() => {
    const inService = checked.filter((c) => c.match).map((c) => `${c.match!.name} Jammu ${c.pincode}`);
    if (inService.length === 0) return "Jammu,India";
    return inService.join("|");
  }, [checked]);

  return (
    <PageShell
      eyebrow="Coverage"
      title="Delivering across Jammu"
      description="Farm-picked in the morning, at your door the same day. Enter your pincode or locality to check the window we serve."
    >
      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { Icon: Truck, k: "22+", v: "Neighbourhoods served" },
          { Icon: Clock, k: "60 min", v: "Fastest delivery window" },
          { Icon: MapPin, k: "Jammu", v: "Home base & farm network" },
        ].map(({ Icon, k, v }) => (
          <div key={v} className="rounded-2xl border border-border/60 bg-card/60 p-6 backdrop-blur">
            <Icon className="size-5 text-primary" />
            <div className="mt-3 font-serif text-3xl font-bold text-foreground">{k}</div>
            <div className="text-sm text-muted-foreground">{v}</div>
          </div>
        ))}
      </section>

      <section className="grid gap-6 md:grid-cols-5">
        <div className="md:col-span-3 rounded-3xl border border-border/60 bg-card/60 backdrop-blur overflow-hidden shadow-[var(--shadow-card)]">
          <iframe
            title="VeggieDoor delivery coverage — Jammu"
            src="https://www.google.com/maps?q=Jammu,India&z=11&output=embed"
            className="w-full h-[420px] border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>

        <div className="md:col-span-2 rounded-3xl border border-border/60 bg-card/60 backdrop-blur p-6">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Check pincode</span>
            <div className="mt-2 flex items-center gap-2 rounded-xl border border-border/70 bg-background px-3">
              <Search className="size-4 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="e.g. 180004 or Gandhi Nagar"
                className="w-full bg-transparent py-3 text-sm outline-none"
              />
            </div>
          </label>

          <div className="mt-4 max-h-[320px] overflow-y-auto pr-1 divide-y divide-border/50">
            {filtered.length === 0 && (
              <p className="py-6 text-sm text-muted-foreground">
                We're not there yet — email <a href="mailto:help@veggiedoor.com" className="text-primary hover:underline">help@veggiedoor.com</a> and we'll add your area to the queue.
              </p>
            )}
            {filtered.map((a) => (
              <div key={`${a.name}-${a.pincode}`} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-foreground">{a.name}</div>
                  <div className="text-xs text-muted-foreground">Pincode {a.pincode}</div>
                </div>
                <span className="rounded-full bg-primary/10 text-primary text-[11px] font-semibold px-2.5 py-1">
                  {a.window}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-border/60 bg-gradient-to-br from-primary/10 via-card/60 to-accent-warm/10 p-8 md:p-10 text-center">
        <h2 className="font-serif text-3xl font-bold text-foreground">Don't see your area?</h2>
        <p className="mt-2 text-muted-foreground max-w-xl mx-auto">
          We're expanding fast across the Jammu region. Drop us your pincode and we'll notify you the day we go live.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a href="mailto:help@veggiedoor.com?subject=Request%20delivery%20in%20my%20area" className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors">
            Request my area
          </a>
          <Link to="/contact" className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/60 px-5 py-3 text-sm font-semibold text-foreground hover:bg-accent transition-colors">
            Contact us
          </Link>
        </div>
      </section>
    </PageShell>
  );
}