// Admin payment recovery: re-check the gateway for a missed webhook, or
// re-open Razorpay checkout for a failed / ₹0 order via a payment link.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, RefreshCw, CreditCard, ExternalLink, Copy, Calculator } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  adminReconcileOrder,
  adminRetryOrderPayment,
  adminRecalculateOrder,
} from "@/lib/payment-ops.functions";
import { formatINR } from "@/lib/veggie-data";

type LinkRow = {
  id: string;
  short_url: string | null;
  status: string;
  amount_paise: number;
  razorpay_payment_id: string | null;
  created_at: string;
};

export function PaymentRecoveryPanel({
  orderId,
  paymentStatus,
  paymentMethod,
  total,
}: {
  orderId: string;
  paymentStatus: string;
  paymentMethod: string;
  total: number;
}) {
  const qc = useQueryClient();
  const [message, setMessage] = useState<string | null>(null);

  const links = useQuery({
    queryKey: ["admin-retry-links", orderId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payment_retry_links")
        .select("id, short_url, status, amount_paise, razorpay_payment_id, created_at")
        .eq("order_id", orderId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as LinkRow[];
    },
  });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["admin-order-detail", orderId] });
    void links.refetch();
  };

  const recheck = useMutation({
    mutationFn: () => adminReconcileOrder({ data: { orderId } }),
    onSuccess: (r) => {
      setMessage(r.reason);
      if (r.payment_status === "paid") toast.success(r.reason);
      else toast.message(r.reason);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const retry = useMutation({
    mutationFn: () => adminRetryOrderPayment({ data: { orderId } }),
    onSuccess: (r) => {
      setMessage(r.reason);
      if (r.ok) toast.success(r.reason);
      else toast.error(r.reason);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const recalc = useMutation({
    mutationFn: () => adminRecalculateOrder({ data: { orderId } }),
    onSuccess: (r) => {
      const lines = r.lines
        .map(
          (l) =>
            `${l.slug} · ${l.pricingMode} · ${l.weightGrams}g × ${l.qty} = ${formatINR(l.lineTotal)}`,
        )
        .join("\n");
      setMessage(`${r.reason}${lines ? `\n${lines}` : ""}`);
      if (r.ok) toast.success(r.reason);
      else toast.error(r.reason);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const isCod = paymentMethod.toLowerCase().startsWith("cod");
  const busy = recheck.isPending || retry.isPending || recalc.isPending;

  return (
    <section className="rounded-3xl border border-border/60 bg-card p-6">
      <h2 className="mb-1 flex items-center gap-2 font-semibold">
        <CreditCard className="size-4 text-primary" /> Payment recovery
      </h2>
      <p className="text-xs text-muted-foreground">
        {isCod
          ? "Cash on delivery — no gateway payment to recover."
          : paymentStatus === "paid"
            ? "This order is settled. Re-check confirms it still matches the gateway."
            : `Unpaid${total <= 0 ? " · ₹0 total will be recomputed from the items" : ` · ${formatINR(total)}`}.`}
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => recheck.mutate()}
          className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60"
        >
          {recheck.isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <RefreshCw className="size-4" />
          )}
          Re-check with gateway
        </button>
        {!isCod && paymentStatus !== "paid" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => retry.mutate()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {retry.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <CreditCard className="size-4" />
            )}
            Retry payment
          </button>
        )}
        {paymentStatus !== "paid" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => recalc.mutate()}
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60"
          >
            {recalc.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Calculator className="size-4" />
            )}
            Recalculate items &amp; total
          </button>
        )}
      </div>

      {message && (
        <p
          aria-live="polite"
          className="mt-3 whitespace-pre-line rounded-xl bg-muted/60 px-3 py-2 text-xs text-muted-foreground"
        >
          {message}
        </p>
      )}

      {(links.data ?? []).length > 0 && (
        <ul className="mt-4 space-y-2 border-t border-border/60 pt-4">
          {(links.data ?? []).map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-semibold">{formatINR(l.amount_paise / 100)}</span>{" "}
                <span className="text-muted-foreground">· {l.status}</span>
                <div className="text-muted-foreground">
                  {new Date(l.created_at).toLocaleString()}
                </div>
              </div>
              {l.short_url && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Copy payment link"
                    onClick={() => {
                      void navigator.clipboard.writeText(l.short_url!);
                      toast.success("Payment link copied");
                    }}
                    className="rounded-full border border-border p-1.5"
                  >
                    <Copy className="size-3.5" />
                  </button>
                  <a
                    href={l.short_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                  >
                    Open <ExternalLink className="size-3" />
                  </a>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
