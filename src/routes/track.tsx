import { createFileRoute, Link } from "@tanstack/react-router";
import { Package, ArrowRight, Truck, CalendarClock } from "lucide-react";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { useOrders } from "@/lib/store";
import { formatINR } from "@/lib/veggie-data";

export const Route = createFileRoute("/track")({
  component: TrackListPage,
  head: () => ({
    meta: [
      { title: "Your orders · VeggieDoor" },
      {
        name: "description",
        content:
          "Track your VeggieDoor deliveries in real time and manage upcoming scheduled orders.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
});

function TrackListPage() {
  const orders = useOrders((s) => s.orders);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-12">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Your orders</p>
        <h1 className="mt-2 font-serif text-5xl font-normal tracking-[-0.02em]">Deliveries</h1>
        {orders.length === 0 ? (
          <div className="mt-10 rounded-[2rem] border border-dashed border-border p-10 text-center">
            <span className="mx-auto grid size-16 place-items-center rounded-full bg-muted text-muted-foreground">
              <Package className="size-6" />
            </span>
            <p className="mt-4 font-serif text-2xl">No orders yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Once you place an order it appears here with live tracking.
            </p>
            <Link
              to="/"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
            >
              Start shopping <ArrowRight className="size-4" />
            </Link>
          </div>
        ) : (
          <ul className="mt-8 space-y-3">
            {orders.map((o) => (
              <li key={o.id}>
                <Link
                  to="/track/$id"
                  params={{ id: o.id }}
                  className="flex items-center gap-4 rounded-2xl border border-border/70 bg-card p-4 hover:border-primary/40 transition-colors"
                >
                  <span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary">
                    {o.delivery.mode === "instant" ? (
                      <Truck className="size-5" />
                    ) : (
                      <CalendarClock className="size-5" />
                    )}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-foreground">
                      {o.id} · {o.status.replaceAll("_", " ")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {o.delivery.mode === "instant"
                        ? `Instant · ${o.items.length} item${o.items.length === 1 ? "" : "s"}`
                        : `${o.delivery.date} · ${o.delivery.slot}`}
                    </p>
                  </div>
                  <span className="font-serif text-lg text-primary">
                    {formatINR(o.totals.total)}
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
      <Footer />
    </div>
  );
}
