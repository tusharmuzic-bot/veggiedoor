// Shared "Razorpay payment details" block used on both the admin Order Details
// page and the customer's order page, so both sides read the same
// server-recorded payment facts (payment id, reference, captured-at, status).
import { useEffect, useState } from "react";
import { CreditCard, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatINR } from "@/lib/veggie-data";
import { Skeleton } from "@/components/ui/skeleton";

export type PaymentFacts = {
  paymentId: string | null;
  razorpayOrderId: string | null;
  capturedAt: string | null;
  amount: number | null;
};

function fmt(ts: string | null): string {
  return ts ? new Date(ts).toLocaleString("en-IN") : "—";
}

export function PaymentDetailsCard({
  orderId,
  paymentMethod,
  paymentStatus,
  transactionId,
  total,
  refreshKey = 0,
  showDashboardLink = false,
  admin = false,
}: {
  orderId: string;
  paymentMethod: string | null;
  paymentStatus: string | null;
  transactionId: string | null;
  total: number | null;
  refreshKey?: number;
  showDashboardLink?: boolean;
  /** Admin view: shows gateway identifiers/references. Customers never do. */
  admin?: boolean;
}) {
  const [facts, setFacts] = useState<PaymentFacts | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    void (async () => {
      // Customers never read gateway tables: they only get the commercial
      // facts already stored on their own order record.
      if (!admin) {
        if (!alive) return;
        setFacts({ paymentId: null, razorpayOrderId: null, capturedAt: null, amount: total });
        setLoading(false);
        return;
      }
      const [captures, events] = await Promise.all([
        supabase
          .from("payment_captures")
          .select("razorpay_payment_id, razorpay_order_id, amount_paise, status, created_at")
          .eq("order_id", orderId)
          .order("created_at", { ascending: false })
          .limit(1),
        supabase
          .from("payment_events")
          .select("transaction_id, amount, payment_status, created_at")
          .eq("order_id", orderId)
          .order("created_at", { ascending: false })
          .limit(20),
      ]);
      if (!alive) return;
      const cap = (captures.data ?? [])[0] as Record<string, unknown> | undefined;
      const evs = (events.data ?? []) as Array<Record<string, unknown>>;
      const settled = evs.find(
        (e) => e["payment_status"] === "paid" || e["payment_status"] === "captured",
      );
      const anyEvent = settled ?? evs[0];
      setFacts({
        paymentId:
          (cap?.["razorpay_payment_id"] as string | undefined) ??
          (anyEvent?.["transaction_id"] as string | undefined) ??
          transactionId,
        razorpayOrderId: (cap?.["razorpay_order_id"] as string | undefined) ?? null,
        capturedAt:
          (cap?.["created_at"] as string | undefined) ??
          (settled?.["created_at"] as string | undefined) ??
          null,
        amount:
          cap?.["amount_paise"] != null
            ? Number(cap["amount_paise"]) / 100
            : anyEvent?.["amount"] != null
              ? Number(anyEvent["amount"])
              : total,
      });
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [orderId, transactionId, total, refreshKey, admin]);

  const isCod = (paymentMethod ?? "").toLowerCase() === "cod";
  const paymentId = facts?.paymentId ?? transactionId;

  return (
    <div className="rounded-2xl border border-border/60 bg-muted/20 p-4 text-sm">
      <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase text-muted-foreground">
        <CreditCard className="size-3.5" />{" "}
        {isCod ? "Payment details" : admin ? "Razorpay payment details" : "Payment details"}
      </p>
      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      ) : (
        <dl className="space-y-1.5">
          <Line
            label="Method"
            value={
              isCod ? "Cash on delivery" : admin ? (paymentMethod ?? "—").toUpperCase() : "Razorpay"
            }
          />
          <Line label="Payment status" value={(paymentStatus ?? "pending").toUpperCase()} />
          {admin && (
            <>
              <Line label="Payment ID" value={paymentId ?? "—"} mono />
              <Line label="Reference / Order ID" value={facts?.razorpayOrderId ?? "—"} mono />
              <Line label="Payment date & time" value={fmt(facts?.capturedAt ?? null)} />
            </>
          )}
          <Line label="Amount" value={formatINR(Number(facts?.amount ?? total ?? 0))} />
          {admin && showDashboardLink && paymentId?.startsWith("pay_") && (
            <a
              href={`https://dashboard.razorpay.com/app/payments/${paymentId}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-primary hover:underline"
            >
              <ExternalLink className="size-3" /> View Razorpay transaction
            </a>
          )}
        </dl>
      )}
    </div>
  );
}

function Line({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={mono ? "font-mono text-[11px] break-all text-right" : "text-right"}>{value}</dd>
    </div>
  );
}
