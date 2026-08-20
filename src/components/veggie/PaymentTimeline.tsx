import { useEffect, useState } from "react";
import { CreditCard } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatINR } from "@/lib/veggie-data";
import { Skeleton } from "@/components/ui/skeleton";

export type PaymentEventRow = {
  id: string;
  event: string;
  payment_status: string | null;
  order_status: string | null;
  transaction_id: string | null;
  amount: number | null;
  source: string;
  reason: string | null;
  created_at: string;
};

const TONE: Record<string, string> = {
  paid: "bg-emerald-500",
  authorized: "bg-amber-500",
  failed: "bg-destructive",
  refunded: "bg-sky-500",
  processed: "bg-sky-600",
  captured: "bg-emerald-600",
};

function label(row: PaymentEventRow) {
  // If we have a specific reason like "Settled from admin retry link", show that
  if (row.event === "payment.captured" && row.reason?.includes("retry link")) {
    return "Payment via Admin Link";
  }

  switch (row.payment_status) {
    case "paid":
    case "captured":
      return "Payment captured";
    case "authorized":
      return "Payment authorized";
    case "failed":
      return "Payment failed";
    case "refunded":
    case "processed":
      return "Refund processed";
    default:
      // Handle generic events
      if (row.event === "payment.retry_link_created") return "Payment link issued";
      if (row.event === "order.total_repaired") return "Total corrected";
      return row.event.replace(/[._]/g, " ");
  }
}

/** Shared audit trail of payment-state transitions, visible to the order owner and to admins. */
export function PaymentTimeline({
  orderId,
  refreshKey = 0,
}: {
  orderId: string;
  refreshKey?: number;
}) {
  const [rows, setRows] = useState<PaymentEventRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    void (async () => {
      const { data } = await supabase
        .from("payment_events")
        .select(
          "id, event, payment_status, order_status, transaction_id, amount, source, reason, created_at",
        )
        .eq("order_id", orderId)
        .order("created_at", { ascending: true });
      if (!alive) return;
      setRows((data ?? []) as unknown as PaymentEventRow[]);
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [orderId, refreshKey]);

  if (loading) {
    return (
      <div className="space-y-4 py-2">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="flex gap-4">
            <Skeleton className="size-2.5 rounded-full mt-1.5" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (rows.length === 0) {
    return <p className="py-2 text-sm text-muted-foreground">No payment events recorded yet.</p>;
  }

  return (
    <ol className="relative space-y-3 border-l border-border/60 pl-4">
      {rows.map((r) => (
        <li key={r.id} className="relative">
          <span
            className={`absolute -left-[19px] top-1.5 grid size-3 place-items-center rounded-full ${TONE[r.payment_status ?? ""] ?? "bg-muted-foreground"}`}
          />
          <p className="text-sm font-semibold capitalize text-foreground">{label(r)}</p>
          <p className="text-xs text-muted-foreground">
            {new Date(r.created_at).toLocaleString("en-IN")} · via {r.source}
            {r.amount != null ? ` · ${formatINR(Math.abs(Number(r.amount)))}` : ""}
          </p>
          {r.reason ? <p className="text-xs italic text-muted-foreground/80">{r.reason}</p> : null}
          {r.transaction_id ? (
            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-muted-foreground/70">
              <CreditCard className="size-3" /> {r.transaction_id}
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
