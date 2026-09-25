import { seoHead, localBusinessLd, breadcrumbLd } from "@/lib/seo-head";
import { createFileRoute, Link } from "@tanstack/react-router";
import { MapPin, Clock, Truck, Search, CheckCircle2, XCircle, X } from "lucide-react";
import { useMemo, useState } from "react";
import { PageShell } from "@/components/veggie/PageShell";
import { AREAS } from "@/lib/delivery-areas";
import { AddressMapPicker } from "@/components/veggie/AddressMapPicker";
import { useQuery } from "@tanstack/react-query";
import { deliveryZonesQuery } from "@/lib/delivery-zones";
import { findCoveringZone } from "@/lib/coverage";

export const Route = createFileRoute("/delivery-areas/")({
  head: () => ({
    ...seoHead({
      path: "/delivery-areas",
      title: "Delivery Areas — VeggieDoor",
      description:
        "Same-day farm-fresh delivery across Jammu — Gandhi Nagar, Trikuta Nagar, Channi Himmat, Bahu Fort, Talab Tillo and more. Check your pincode.",
    }),
    scripts: [
      localBusinessLd(AREAS),
      breadcrumbLd([
        { name: "Home", path: "/" },
        { name: "Delivery Areas", path: "/delivery-areas" },
      ]),
    ],
  }),
  component: DeliveryAreasPage,
});

function DeliveryAreasPage() {
  const [q, setQ] = useState("");
  const [pins, setPins] = useState<string[]>([]);
  const [mapPoint, setMapPoint] = useState<{ lat: number | null; lng: number | null; pincode: string }>({ lat: null, lng: null, pincode: "" });
  const { data: zones = [] } = useQuery(deliveryZonesQuery);
  const mapCoverage = findCoveringZone(zones, mapPoint.lat, mapPoint.lng, mapPoint.pincode);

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
          <AddressMapPicker
            lat={mapPoint.lat}
            lng={mapPoint.lng}
            className="h-full border-0"
            onChange={(pick) => setMapPoint({ lat: pick.lat, lng: pick.lng, pincode: pick.pincode ?? "" })}
          />
          {mapPoint.lat != null ? (
            <p className={`border-t px-4 py-3 text-sm font-semibold ${mapCoverage.covered ? "border-primary/30 bg-primary/5 text-primary" : "border-destructive/30 bg-destructive/5 text-destructive"}`}>
              {mapCoverage.covered ? `We deliver here · ${mapCoverage.zone?.name} · ${mapCoverage.zone?.eta_window}` : "This pin is outside our delivery area."}
            </p>
          ) : null}
        </div>

        <div className="md:col-span-2 rounded-3xl border border-border/60 bg-card/60 backdrop-blur p-6">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Check pincodes
            </span>
            <div className="mt-2 flex items-center gap-2 rounded-xl border border-border/70 bg-background px-3">
              <Search className="size-4 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    handleCheck();
                  }
                }}
                onPaste={(e) => {
                  const text = e.clipboardData.getData("text");
                  if (/\d{6}/.test(text)) {
                    e.preventDefault();
                    addPins(text);
                  }
                }}
                placeholder="180004, 180012, 180015…"
                inputMode="numeric"
                className="w-full bg-transparent py-3 text-sm outline-none"
              />
              <button
                type="button"
                onClick={handleCheck}
                className="rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Check
              </button>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Enter or paste up to 10 pincodes — press Enter or comma to add.
            </p>
          </label>

          {checked.length > 0 && (
            <div className="mt-4 space-y-2">
              {checked.map(({ pincode, match }) => (
                <div
                  key={pincode}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 ${
                    match
                      ? "border-primary/30 bg-primary/5"
                      : "border-destructive/30 bg-destructive/5"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {match ? (
                      <CheckCircle2 className="size-4 text-primary shrink-0" />
                    ) : (
                      <XCircle className="size-4 text-destructive shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-foreground tabular-nums">
                        {pincode}
                      </div>
                      <div className="text-[11px] text-muted-foreground truncate">
                        {match ? `${match.name} · ${match.window}` : "Not in coverage yet"}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => setPins((p) => p.filter((x) => x !== pincode))}
                    className="rounded-full p-1 text-muted-foreground hover:text-foreground"
                    aria-label={`Remove ${pincode}`}
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}
              <button
                onClick={() => setPins([])}
                className="text-[11px] text-muted-foreground hover:text-foreground underline underline-offset-2"
              >
                Clear all
              </button>
            </div>
          )}

          <div className="mt-5 pt-4 border-t border-border/50">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2">
              Or browse coverage
            </p>
            <div className="max-h-[240px] overflow-y-auto pr-1 divide-y divide-border/50">
              {filtered.length === 0 && (
                <p className="py-6 text-sm text-muted-foreground">
                  We're not there yet — email{" "}
                  <a href="mailto:help@veggiedoor.com" className="text-primary hover:underline">
                    help@veggiedoor.com
                  </a>{" "}
                  and we'll add your area.
                </p>
              )}
              {filtered.map((a) => (
                <Link
                  key={`${a.name}-${a.pincode}`}
                  to="/delivery-areas/$area"
                  params={{ area: a.slug }}
                  onClick={() => {
                    (window as any).posthog?.capture("delivery_hub_search_result_clicked", {
                      area_name: a.name,
                      pincode: a.pincode,
                    });
                  }}
                  className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-primary/5 rounded-lg px-2 -mx-2 transition-colors"
                >
                  <div>
                    <div className="text-sm font-semibold text-foreground">{a.name}</div>
                    <div className="text-xs text-muted-foreground">Pincode {a.pincode}</div>
                  </div>
                  <span className="rounded-full bg-primary/10 text-primary text-[11px] font-semibold px-2.5 py-1">
                    {a.window}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-border/60 bg-card/60 backdrop-blur p-8">
        <h2 className="font-serif text-3xl font-bold text-foreground">
          Neighbourhoods we deliver to in Jammu
        </h2>
        <p className="mt-2 text-muted-foreground">
          Open your area for its pincode, delivery window and available slots.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {AREAS.map((a) => (
            <Link
              key={a.slug}
              to="/delivery-areas/$area"
              params={{ area: a.slug }}
              onClick={() => {
                (window as any).posthog?.capture("delivery_hub_area_clicked", {
                  area_name: a.name,
                  pincode: a.pincode,
                });
              }}
              className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-background/60 px-4 py-3 hover:bg-accent transition-colors"
            >
              <span>
                <span className="block text-sm font-semibold text-foreground">{a.name}</span>
                <span className="block text-xs text-muted-foreground">Pincode {a.pincode}</span>
              </span>
              <span className="rounded-full bg-primary/10 text-primary text-[11px] font-semibold px-2.5 py-1">
                {a.window}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-border/60 bg-gradient-to-br from-primary/10 via-card/60 to-accent-warm/10 p-8 md:p-10 text-center">
        <h2 className="font-serif text-3xl font-bold text-foreground">Don't see your area?</h2>
        <p className="mt-2 text-muted-foreground max-w-xl mx-auto">
          We're expanding fast across the Jammu region. Drop us your pincode and we'll notify you
          the day we go live.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a
            href="mailto:help@veggiedoor.com?subject=Request%20delivery%20in%20my%20area"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Request my area
          </a>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/60 px-5 py-3 text-sm font-semibold text-foreground hover:bg-accent transition-colors"
          >
            Contact us
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
