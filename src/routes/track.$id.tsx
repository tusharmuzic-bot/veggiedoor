import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Circle,
  Phone,
  MessageCircle,
  Clock,
  X,
  CalendarClock,
  ArrowLeft,
  Download,
  ShieldCheck,
  Camera,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { LiveTrackingMap } from "@/components/veggie/LiveTrackingMap";
import { useOrders, type OrderStatus } from "@/lib/store";
import { useOrderRealtime } from "@/lib/order-realtime";
import { formatINR, getProduct, formatWeight } from "@/lib/veggie-data";
import {
  SLOTS,
  nextDays,
  isSlotAvailable,
  seatsAvailable,
  canEditOrCancel,
  minutesUntil,
  slotCutoff,
} from "@/lib/scheduling";

export const Route = createFileRoute("/track/$id")({
  component: TrackDetail,
  head: ({ params }) => ({
    meta: [{ title: `Order ${params.id} · VeggieDoor` }, { name: "robots", content: "noindex" }],
  }),
  notFoundComponent: () => (
    <div className="min-h-screen grid place-items-center p-6 text-center">
      <div>
        <h1 className="font-serif text-3xl">Order not found</h1>
        <Link to="/track" className="mt-4 inline-block text-primary underline">
          Your orders
        </Link>
      </div>
    </div>
  ),
});

const FLOW: { key: OrderStatus; label: string }[] = [
  { key: "confirmed", label: "Order confirmed" },
  { key: "packed", label: "Harvest packed" },
  { key: "out_for_delivery", label: "Out for delivery" },
  { key: "arriving", label: "Arriving soon" },
  { key: "delivered", label: "Delivered" },
];

function TrackDetail() {
  const { id } = Route.useParams();
  useOrderRealtime(id);
  const [serverMeta, setServerMeta] = useState<{
    delivery_otp: string | null;
    otp_verified_at: string | null;
    proof_photo_url: string | null;
    delivered_by: string | null;
    status: string | null;
  } | null>(null);

  // Pull server-side delivery verification data (OTP to share with the rider,
  // proof-of-delivery photo, delivered_by name) whenever the order id is a
  // real Supabase order and progress reaches out-for-delivery / delivered.
  useEffect(() => {
    let cancelled = false;
    async function load() {
      const { data } = await supabase
        .from("orders")
        .select("delivery_otp, otp_verified_at, proof_photo_url, delivered_by, status")
        .eq("id", id)
        .maybeSingle();
      if (!cancelled && data) setServerMeta(data as never);
    }
    void load();
    const ch = supabase
      .channel(`order-track-${id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${id}` },
        () => void load(),
      )
      .subscribe();
    return () => {
      cancelled = true;
      void supabase.removeChannel(ch);
    };
  }, [id]);

  const order = useOrders((s) => s.orders.find((o) => o.id === id));
  const cancel = useOrders((s) => s.cancel);
  const reschedule = useOrders((s) => s.reschedule);
  const advance = useOrders((s) => s.advance);
  const [editing, setEditing] = useState(false);
  const [dateISO, setDateISO] = useState(order?.delivery.date ?? nextDays(1)[0].iso);
  const [slotId, setSlotId] = useState<string | null>(null);
  const days = useMemo(() => nextDays(5), []);

  // Rider contact details — in a real deployment these come from the dispatch
  // system; for now the storefront exposes a shared rider hotline so the
  // "call / message" actions work end-to-end on every device.
  const RIDER = {
    name: "Arjun M.",
    phone: "+919999900000",
    whatsapp: "919999900000",
  } as const;
  const riderReachable = order?.status === "out_for_delivery" || order?.status === "arriving";

  // Simulated live progression for instant orders so the tracker actually moves.
  useEffect(() => {
    if (
      !order ||
      order.delivery.mode !== "instant" ||
      order.status === "delivered" ||
      order.status === "cancelled"
    )
      return;
    const t = setTimeout(() => {
      const idx = FLOW.findIndex((f) => f.key === order.status);
      const next = FLOW[Math.min(FLOW.length - 1, idx + 1)];
      if (next && next.key !== order.status) advance(order.id, next.key);
    }, 20_000);
    return () => clearTimeout(t);
  }, [order, advance]);

  if (!order) throw notFound();

  const currentIdx = FLOW.findIndex((f) => f.key === order.status);
  const canEdit =
    order.delivery.mode === "scheduled" &&
    canEditOrCancel(order.delivery.cutoffAt) &&
    order.status === "confirmed";

  function commitReschedule() {
    const slot = SLOTS.find((s) => s.id === slotId);
    if (!slot) return;
    reschedule(order!.id, dateISO, slot.label);
    // Update cutoff to the new slot.
    useOrders.setState((st) => ({
      orders: st.orders.map((o) =>
        o.id === order!.id
          ? { ...o, delivery: { ...o.delivery, cutoffAt: slotCutoff(dateISO, slot) } }
          : o,
      ),
    }));
    toast.success("Delivery rescheduled");
    setEditing(false);
    setSlotId(null);
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-5xl px-4 sm:px-6 pt-12 pb-10">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/track"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" /> All orders
          </Link>
          <button
            onClick={async () => {
              try {
                const { downloadOrderReceipt } = await import("@/lib/receipt");
                await downloadOrderReceipt(order);
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Could not generate receipt");
              }
            }}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <Download className="size-3.5" /> Download receipt
          </button>
        </div>
        <header className="mt-4 mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Live tracking</p>
          <h1 className="mt-2 font-serif text-5xl md:text-6xl font-normal tracking-[-0.02em]">
            Order #{order.id}
          </h1>
        </header>

        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div
            className="rounded-[2rem] overflow-hidden border border-border/70 bg-card"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="p-3 sm:p-4">
              <LiveTrackingMap
                status={order.status}
                etaMinutes={order.delivery.etaMinutes}
                destinationLabel={`${order.address.line1}, ${order.address.city}`}
                createdAt={order.createdAt}
                orderId={order.id}
                destination={
                  order.address.latitude != null && order.address.longitude != null
                    ? { lat: order.address.latitude, lng: order.address.longitude }
                    : null
                }
              />
            </div>
            <div className="p-6">
              <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Delivery milestones
              </p>
              <ol className="space-y-5" aria-label="Delivery milestones">
                {FLOW.map((s, i) => {
                  const done = i < currentIdx || order.status === "delivered";
                  const active =
                    i === currentIdx &&
                    order.status !== "delivered" &&
                    order.status !== "cancelled";
                  const stampMs = order.statusHistory?.[s.key];
                  const stamp = stampMs
                    ? new Date(stampMs).toLocaleTimeString([], {
                        hour: "numeric",
                        minute: "2-digit",
                      })
                    : null;
                  // Simple ETA hint for upcoming milestones: even split of remaining ETA.
                  const remaining = FLOW.length - 1 - currentIdx;
                  const perStage =
                    remaining > 0
                      ? Math.max(1, Math.round((order.delivery.etaMinutes ?? 30) / remaining))
                      : 0;
                  const stagesAhead = i - currentIdx;
                  const etaHint =
                    !done && !active && stagesAhead > 0
                      ? `in ~${perStage * stagesAhead} min`
                      : null;
                  return (
                    <li key={s.key} className="flex items-start gap-4">
                      <span
                        className={`mt-0.5 grid size-6 place-items-center rounded-full ${done || active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                      >
                        {done ? (
                          <CheckCircle2 className="size-4" />
                        ) : (
                          <Circle
                            className={`size-3 ${active ? "animate-pulse fill-primary text-primary" : ""}`}
                          />
                        )}
                      </span>
                      <div className="flex-1 flex items-center justify-between gap-3">
                        <p
                          className={`text-sm font-semibold ${done || active ? "text-foreground" : "text-muted-foreground"}`}
                        >
                          {s.label}
                          {active && (
                            <span className="ml-2 text-[10px] font-bold uppercase tracking-widest text-primary">
                              Now
                            </span>
                          )}
                        </p>
                        <span className="text-[11px] tabular-nums text-muted-foreground">
                          {stamp ?? etaHint ?? "—"}
                        </span>
                      </div>
                    </li>
                  );
                })}
                {order.status === "cancelled" && (
                  <li className="flex items-start gap-4">
                    <span className="mt-0.5 grid size-6 place-items-center rounded-full bg-destructive text-destructive-foreground">
                      <X className="size-3.5" />
                    </span>
                    <div className="flex-1 flex items-center justify-between">
                      <p className="text-sm font-semibold text-destructive">Order cancelled</p>
                      <span className="text-[11px] tabular-nums text-muted-foreground">
                        {order.statusHistory?.cancelled
                          ? new Date(order.statusHistory.cancelled).toLocaleTimeString([], {
                              hour: "numeric",
                              minute: "2-digit",
                            })
                          : ""}
                      </span>
                    </div>
                  </li>
                )}
              </ol>
            </div>
          </div>

          <aside className="space-y-4">
            {serverMeta?.delivery_otp &&
              serverMeta.status === "out_for_delivery" &&
              !serverMeta.otp_verified_at && (
                <div className="rounded-3xl border border-primary/40 bg-primary/5 p-5">
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary">
                    <ShieldCheck className="size-3.5" /> Share this OTP at handover
                  </p>
                  <p className="mt-3 font-mono text-3xl tracking-[0.4em] text-foreground">
                    {serverMeta.delivery_otp}
                  </p>
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    Your rider will ask for this 6-digit code to confirm delivery.
                  </p>
                </div>
              )}
            {serverMeta &&
              (serverMeta.status === "delivered" ||
                serverMeta.otp_verified_at ||
                serverMeta.proof_photo_url) && (
                <div className="rounded-3xl border border-primary/40 bg-primary/5 p-5">
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary">
                    <CheckCircle2 className="size-3.5" /> Delivered
                  </p>
                  {serverMeta.otp_verified_at && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Verified at {new Date(serverMeta.otp_verified_at).toLocaleString()}
                      {serverMeta.delivered_by ? ` · by ${serverMeta.delivered_by}` : ""}.
                    </p>
                  )}
                  {serverMeta.proof_photo_url && (
                    <a
                      href={serverMeta.proof_photo_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 block overflow-hidden rounded-xl border border-border"
                    >
                      <img
                        src={serverMeta.proof_photo_url}
                        alt="Proof of delivery"
                        className="h-40 w-full object-cover"
                      />
                      <span className="flex items-center justify-center gap-1 bg-background/80 py-1 text-[11px] font-semibold">
                        <Camera className="size-3" /> Proof of delivery
                      </span>
                    </a>
                  )}
                </div>
              )}
            <div className="rounded-3xl border border-border/70 bg-card p-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Your rider
              </p>
              <div className="mt-3 flex items-center gap-3">
                <div className="grid size-12 place-items-center rounded-full bg-primary/10 text-primary font-serif text-xl">
                  A
                </div>
                <div>
                  <p className="font-semibold text-foreground">{RIDER.name}</p>
                  <p className="text-xs text-muted-foreground">4.98 ★ · 2,140 deliveries</p>
                </div>
              </div>
              {riderReachable ? (
                <>
                  <p className="mt-3 text-[11px] text-muted-foreground">
                    Reach {RIDER.name.split(" ")[0]} directly while your order is out for delivery.
                  </p>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <a
                      href={`tel:${RIDER.phone}`}
                      aria-label={`Call rider ${RIDER.name}`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-primary py-2.5 text-xs font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
                    >
                      <Phone className="size-3.5" /> Call
                    </a>
                    <a
                      href={`sms:${RIDER.phone}?body=${encodeURIComponent(`Hi, this is about order #${order.id}.`)}`}
                      aria-label={`Send SMS to rider ${RIDER.name}`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-primary/10 py-2.5 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground transition-colors"
                    >
                      <MessageCircle className="size-3.5" /> SMS
                    </a>
                    <a
                      href={`https://wa.me/${RIDER.whatsapp}?text=${encodeURIComponent(`Hi ${RIDER.name.split(" ")[0]}, this is about my VeggieDoor order #${order.id}.`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Message rider ${RIDER.name} on WhatsApp`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-primary/10 py-2.5 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground transition-colors"
                    >
                      <MessageCircle className="size-3.5" /> Chat
                    </a>
                  </div>
                </>
              ) : (
                <p className="mt-4 rounded-2xl bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
                  Rider contact unlocks once your order is out for delivery.
                </p>
              )}
            </div>

            <div className="rounded-3xl border border-border/70 bg-card p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                <Clock className="size-3.5" /> Delivery
              </div>
              <p className="mt-2 font-serif text-2xl text-foreground transition-all duration-700 ease-out">
                {order.delivery.mode === "instant"
                  ? (() => {
                      const e = order.delivery.etaMinutes ?? 30;
                      const j = Math.max(1, Math.round(e * 0.2));
                      return `Instant · ${Math.max(1, e - j)}–${e + j} min`;
                    })()
                  : `${order.delivery.date} · ${order.delivery.slot}`}
              </p>
              {order.delivery.mode === "instant" && (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Confidence range tightens as your rider gets closer.
                </p>
              )}
              {order.delivery.cutoffAt && canEdit && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Editable for {minutesUntil(order.delivery.cutoffAt)} more min
                </p>
              )}
              {canEdit && (
                <div className="mt-4 flex gap-2">
                  <button
                    onClick={() => setEditing((v) => !v)}
                    className="flex-1 rounded-full bg-primary/10 py-2 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground transition-colors inline-flex items-center justify-center gap-1"
                  >
                    <CalendarClock className="size-3.5" /> Reschedule
                  </button>
                  <button
                    onClick={() => {
                      cancel(order.id);
                      toast.success("Order cancelled");
                    }}
                    className="flex-1 rounded-full border border-destructive/30 py-2 text-xs font-semibold text-destructive hover:bg-destructive hover:text-destructive-foreground transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              )}
              {editing && canEdit && (
                <div className="mt-4 space-y-3 rounded-2xl border border-border/60 bg-background p-3">
                  <div className="grid grid-cols-5 gap-1.5">
                    {days.map((d) => (
                      <button
                        key={d.iso}
                        onClick={() => {
                          setDateISO(d.iso);
                          setSlotId(null);
                        }}
                        className={`rounded-xl px-1 py-2 text-center text-[10px] ${dateISO === d.iso ? "bg-primary text-primary-foreground" : "bg-card border border-border"}`}
                      >
                        <div className="font-semibold">{d.label}</div>
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SLOTS.map((s) => {
                      const avail = isSlotAvailable(dateISO, s);
                      const seats = seatsAvailable(dateISO, s);
                      const sel = slotId === s.id;
                      return (
                        <button
                          key={s.id}
                          disabled={!avail}
                          onClick={() => setSlotId(s.id)}
                          className={`rounded-xl px-2 py-1.5 text-left text-[11px] ${
                            !avail
                              ? "bg-muted/40 text-muted-foreground/50 line-through"
                              : sel
                                ? "bg-primary text-primary-foreground"
                                : "bg-card border border-border"
                          }`}
                        >
                          {s.label}
                          {avail && seats < 5 && !sel && (
                            <span className="block text-amber-600">{seats} left</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    onClick={commitReschedule}
                    disabled={!slotId}
                    className="w-full rounded-full bg-primary py-2 text-xs font-semibold text-primary-foreground disabled:opacity-40"
                  >
                    Confirm new slot
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-3xl border border-border/70 bg-card p-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Basket
              </p>
              <ul className="mt-3 space-y-2">
                {order.items.map((i) => {
                  const p = getProduct(i.slug);
                  if (!p) return null;
                  return (
                    <li
                      key={`${i.slug}-${i.weightGrams}`}
                      className="flex items-center justify-between text-sm"
                    >
                      <span className="truncate text-foreground">
                        {p.name}{" "}
                        <span className="text-muted-foreground">
                          · {formatWeight(i.weightGrams)} × {i.qty}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-4 flex justify-between border-t border-border/60 pt-3 text-sm">
                <span className="text-muted-foreground">Total</span>
                <span className="font-serif text-xl text-primary">
                  {formatINR(order.totals.total)}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </main>
      <Footer />
    </div>
  );
}
