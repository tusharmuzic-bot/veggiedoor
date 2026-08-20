import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Loader2, Radar, Package, MapPin, Phone, Clock, CheckCircle2, Circle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { AccountShell, GlassPanel, SectionHeading } from "@/components/veggie/AccountShell";
import { LiveTrackingMap } from "@/components/veggie/LiveTrackingMap";
import type { OrderStatus } from "@/lib/store";

export const Route = createFileRoute("/_authenticated/account/live-tracking")({
  component: LiveTrackingPage,
  head: () => ({
    meta: [{ title: "Live tracking · VeggieDoor" }, { name: "robots", content: "noindex" }],
  }),
});

type ActiveOrder = {
  id: string;
  order_number: string;
  status: OrderStatus | string;
  created_at: string;
  estimated_delivery_at: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  address_snapshot: Record<string, unknown> | null;
};

const FLOW: { key: string; label: string; hint: string }[] = [
  { key: "confirmed", label: "Confirmed", hint: "We received your order" },
  { key: "preparing", label: "Preparing", hint: "Fresh picks being packed" },
  { key: "packed", label: "Packed", hint: "Sealed and ready" },
  { key: "out_for_delivery", label: "Out for delivery", hint: "Rider on the way" },
  { key: "delivered", label: "Delivered", hint: "Enjoy your basket!" },
];

const ACTIVE = ["pending", "confirmed", "preparing", "packed", "out_for_delivery"];

function LiveTrackingPage() {
  const { user } = useAuth();
  const [order, setOrder] = useState<ActiveOrder | null>(null);
  const [events, setEvents] = useState<
    Array<{ id: string; status: string; created_at: string; note: string | null }>
  >([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let mounted = true;

    async function load() {
      const { data: rows } = await supabase
        .from("orders")
        .select(
          "id, order_number, status, created_at, estimated_delivery_at, driver_name, driver_phone, address_snapshot",
        )
        .eq("user_id", user!.id)
        .in("status", ACTIVE)
        .order("created_at", { ascending: false })
        .limit(1);
      const o = (rows?.[0] ?? null) as ActiveOrder | null;
      if (!mounted) return;
      setOrder(o);
      if (o) {
        const { data: ev } = await supabase
          .from("order_status_events")
          .select("id, status, created_at, note")
          .eq("order_id", o.id)
          .order("created_at", { ascending: true });
        if (mounted) setEvents((ev ?? []) as typeof events);
      } else {
        setEvents([]);
      }
      if (mounted) setLoading(false);
    }
    void load();

    const ch = supabase
      .channel(`account-live-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders", filter: `user_id=eq.${user.id}` },
        () => void load(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "order_status_events" },
        () => void load(),
      )
      .subscribe();

    return () => {
      mounted = false;
      void supabase.removeChannel(ch);
    };
  }, [user]);

  const currentStep = useMemo(
    () => FLOW.findIndex((f) => f.key === order?.status),
    [order?.status],
  );
  const addr = (order?.address_snapshot ?? {}) as Record<string, unknown>;
  const destination =
    order && typeof addr.latitude === "number" && typeof addr.longitude === "number"
      ? { lat: addr.latitude as number, lng: addr.longitude as number }
      : null;
  const destinationLabel = [addr.line1, addr.city].filter(Boolean).join(", ") || "Your address";
  const etaMinutes = order?.estimated_delivery_at
    ? Math.max(
        0,
        Math.round((new Date(order.estimated_delivery_at).getTime() - Date.now()) / 60000),
      )
    : undefined;

  if (loading) {
    return (
      <AccountShell title="Live tracking">
        <div className="grid place-items-center py-24">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      </AccountShell>
    );
  }

  if (!order) {
    return (
      <AccountShell
        title="Live tracking"
        description="Follow every basket in real time — with a live map when it's on its way."
      >
        <GlassPanel className="text-center py-14">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-muted text-muted-foreground">
            <Package className="size-7" />
          </span>
          <p className="mt-4 font-serif text-2xl">Nothing on the way</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Place an order and this page will spring to life with rider updates.
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Link
              to="/shop"
              search={{ q: undefined, category: undefined, mode: "instant" }}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              Start shopping
            </Link>
            <Link
              to="/account/orders"
              search={{ page: 1, q: "", tab: "active" } as any}
              className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card px-5 py-2.5 text-sm font-semibold hover:bg-muted"
            >
              All orders
            </Link>
          </div>
        </GlassPanel>
      </AccountShell>
    );
  }

  return (
    <AccountShell title="Live tracking" description={`Latest active order · ${order.order_number}`}>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <GlassPanel className="!p-0 overflow-hidden">
            <LiveTrackingMap
              status={order.status as OrderStatus}
              etaMinutes={etaMinutes}
              destinationLabel={destinationLabel}
              destination={destination}
              createdAt={new Date(order.created_at).getTime()}
              orderId={order.id}
            />
          </GlassPanel>

          <GlassPanel>
            <SectionHeading title="Progress" />
            <ol className="space-y-4">
              {FLOW.map((step, i) => {
                const reached = i <= currentStep;
                const active = i === currentStep;
                const event = events.find((e) => e.status === step.key);
                return (
                  <li key={step.key} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      {reached ? (
                        <CheckCircle2
                          className={`size-6 ${active ? "text-primary animate-pulse" : "text-primary"}`}
                        />
                      ) : (
                        <Circle className="size-6 text-muted-foreground/40" />
                      )}
                      {i < FLOW.length - 1 && (
                        <span
                          className={`mt-1 w-px flex-1 ${reached ? "bg-primary/40" : "bg-border"}`}
                          style={{ minHeight: 24 }}
                        />
                      )}
                    </div>
                    <div className="pb-4">
                      <p
                        className={`font-semibold ${reached ? "text-foreground" : "text-muted-foreground"}`}
                      >
                        {step.label}
                      </p>
                      <p className="text-xs text-muted-foreground">{step.hint}</p>
                      {event && (
                        <p className="mt-0.5 text-[11px] text-muted-foreground/80">
                          {new Date(event.created_at).toLocaleString("en-IN")}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </GlassPanel>
        </div>

        <aside className="space-y-4">
          <GlassPanel>
            <SectionHeading title="Delivery" />
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 text-primary shrink-0" />
                <div>
                  <p className="font-semibold text-foreground">{destinationLabel}</p>
                  <p className="text-xs text-muted-foreground">
                    {[addr.state, addr.pincode].filter(Boolean).join(" ")}
                  </p>
                </div>
              </div>
              {etaMinutes != null && (
                <div className="flex items-center gap-2">
                  <Clock className="size-4 text-primary" />
                  <span className="text-foreground font-semibold">ETA ~{etaMinutes} min</span>
                </div>
              )}
              {order.driver_name && (
                <div className="rounded-xl bg-muted/50 p-3">
                  <p className="text-xs text-muted-foreground">Rider</p>
                  <p className="font-semibold text-foreground">{order.driver_name}</p>
                  {order.driver_phone && (
                    <a
                      href={`tel:${order.driver_phone}`}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                    >
                      <Phone className="size-3" /> Call rider
                    </a>
                  )}
                </div>
              )}
            </div>
            <div className="mt-4 grid gap-2">
              <Link
                to="/track/$id"
                params={{ id: order.id }}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
              >
                <Radar className="size-3.5" /> Full tracker
              </Link>
              <Link
                to="/account/orders/$id"
                params={{ id: order.id }}
                search={{ page: 1, q: "", tab: "active" } as any}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-border/60 bg-card px-4 py-2 text-xs font-semibold hover:bg-muted"
              >
                Order details
              </Link>
            </div>
          </GlassPanel>
        </aside>
      </div>
    </AccountShell>
  );
}
