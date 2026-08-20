import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Loader2, RefreshCw, Radar, XCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { usePaymentPoll } from "@/hooks/use-payment-poll";
import { AccountShell, GlassPanel, SectionHeading } from "@/components/veggie/AccountShell";
import { PaymentTimeline } from "@/components/veggie/PaymentTimeline";
import { formatINR } from "@/lib/veggie-data";

export const Route = createFileRoute("/_authenticated/order-status/$id")({
  component: OrderStatusPage,
  head: () => ({
    meta: [
      { title: "Order status · VeggieDoor" },
      {
        name: "description",
        content: "Follow your VeggieDoor order from payment to doorstep in real time.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
});

type OrderRow = {
  id: string;
  created_at: string;
  status: string;
  payment_status: string;
  payment_method: string | null;
  transaction_id: string | null;
  total: number | null;
};

type StepState = "done" | "active" | "failed" | "todo";

function StepRow({ state, title, detail }: { state: StepState; title: string; detail: string }) {
  const Icon =
    state === "done"
      ? CheckCircle2
      : state === "failed"
        ? XCircle
        : state === "active"
          ? Loader2
          : Clock;
  return (
    <li className="flex items-start gap-3">
      <Icon
        className={`mt-0.5 size-5 shrink-0 ${
          state === "done"
            ? "text-primary"
            : state === "failed"
              ? "text-destructive"
              : state === "active"
                ? "animate-spin text-primary"
                : "text-muted-foreground/60"
        }`}
      />
      <div>
        <p
          className={`text-sm font-semibold ${state === "todo" ? "text-muted-foreground" : "text-foreground"}`}
        >
          {title}
        </p>
        <p className="text-xs text-muted-foreground">{detail}</p>
      </div>
    </li>
  );
}

function OrderStatusPage() {
  const { id } = useParams({ from: "/_authenticated/order-status/$id" });
  const { user } = useAuth();
  const [order, setOrder] = useState<OrderRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [gatewayOpened, setGatewayOpened] = useState(false);

  const live = usePaymentPoll(id, !!user);

  useEffect(() => {
    if (!user || !id) return;
    let alive = true;
    void (async () => {
      const { data } = await supabase
        .from("orders")
        .select("id, created_at, status, payment_status, payment_method, transaction_id, total")
        .eq("id", id)
        .eq("user_id", user.id)
        .maybeSingle();
      const { count } = await supabase
        .from("payment_events")
        .select("id", { count: "exact", head: true })
        .eq("order_id", id);
      if (!alive) return;
      setOrder((data ?? null) as OrderRow | null);
      setGatewayOpened((count ?? 0) > 0);
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [id, user, live.checkedAt]);

  if (loading) {
    return (
      <AccountShell title="Order status">
        <div className="grid place-items-center py-20">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      </AccountShell>
    );
  }
  if (!order) {
    return (
      <AccountShell title="Order status">
        <GlassPanel>
          We couldn't find that order.{" "}
          <Link to="/account/orders" search={{ page: 1, q: "", tab: "active" } as any} className="text-primary underline">
            Back to your orders
          </Link>
        </GlassPanel>
      </AccountShell>
    );
  }

  const paymentStatus = live.paymentStatus ?? order.payment_status;
  const status = live.status ?? order.status;
  const isCod = (order.payment_method ?? "").toLowerCase().startsWith("cod");
  const paid = paymentStatus === "paid";
  const failed = paymentStatus === "failed";

  const steps: Array<{ title: string; detail: string; state: StepState }> = [
    {
      title: "Order saved",
      detail: `Reference ${order.id.slice(0, 8)} · ${new Date(order.created_at).toLocaleString("en-IN")}`,
      state: "done",
    },
    ...(isCod
      ? []
      : [
          {
            title: "Razorpay checkout opened",
            detail:
              gatewayOpened || paid || live.transactionId
                ? "Payment session created with the gateway."
                : "Waiting for the payment window to be started.",
            state: (gatewayOpened || paid || live.transactionId ? "done" : "active") as StepState,
          },
        ]),
    {
      title: isCod ? "Cash on delivery confirmed" : "Payment confirmed",
      detail: paid
        ? `Captured${live.transactionId ? ` · ${live.transactionId}` : ""}`
        : failed
          ? "The gateway reported a failed payment. You can retry from your orders."
          : isCod
            ? "You'll pay the rider on delivery."
            : "Checking with Razorpay every few seconds…",
      state: paid ? "done" : failed ? "failed" : isCod ? "done" : "active",
    },
    {
      title: "Order confirmed by VeggieDoor",
      detail:
        status === "confirmed" || status === "delivered" || status === "out_for_delivery"
          ? `Current status: ${status.replace(/_/g, " ")}`
          : "Confirms as soon as payment settles.",
      state: status === "pending" ? (paid ? "active" : "todo") : "done",
    },
  ];

  return (
    <AccountShell title="Order status">
      <GlassPanel>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <SectionHeading title="Live order status" />
            <p className="mt-2 text-sm text-muted-foreground">
              Total {formatINR(Number(order.total ?? 0))} · payment{" "}
              <span
                className={
                  paid
                    ? "font-semibold text-primary"
                    : failed
                      ? "font-semibold text-destructive"
                      : "font-semibold text-foreground"
                }
              >
                {paymentStatus}
              </span>
            </p>
          </div>
          <button
            onClick={() => void live.refresh()}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold hover:bg-muted"
          >
            <RefreshCw className={`size-3.5 ${live.polling ? "animate-spin" : ""}`} /> Check now
          </button>
        </div>

        <ol aria-live="polite" className="mt-6 space-y-4">
          {steps.map((s) => (
            <StepRow key={s.title} state={s.state} title={s.title} detail={s.detail} />
          ))}
        </ol>

        <p className="mt-4 text-xs text-muted-foreground">
          {live.checkedAt
            ? `Last checked ${new Date(live.checkedAt).toLocaleTimeString("en-IN")}`
            : "Checking…"}
          {live.settled
            ? " · final state reached, polling stopped"
            : live.stopped
              ? " · auto-refresh paused — use Check now"
              : " · auto-refreshing"}
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/track/$id"
            params={{ id: order.id }}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
          >
            <Radar className="size-4" /> Live tracking
          </Link>
          <Link
            to="/account/orders/$id"
            params={{ id: order.id }}
            search={{ page: 1, q: "", tab: "active" } as any}
            className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-2.5 text-sm font-semibold hover:bg-muted"
          >
            Order details
          </Link>
        </div>
      </GlassPanel>

      <GlassPanel className="mt-6">
        <SectionHeading title="Payment timeline" />
        <div className="mt-4">
          <PaymentTimeline orderId={order.id} refreshKey={live.checkedAt ?? 0} />
        </div>
      </GlassPanel>
    </AccountShell>
  );
}
