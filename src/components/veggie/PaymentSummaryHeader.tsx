import { useEffect, useState } from "react";
import { CreditCard, History, MinusCircle, PlusCircle, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatINR } from "@/lib/veggie-data";

export function PaymentSummaryHeader({ orderId, total, refreshKey = 0 }: { orderId: string; total: number; refreshKey?: number }) {
  const [stats, setStats] = useState({ paid: 0, refunded: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    void (async () => {
      // payment_events is the source of truth for all lifecycle transitions
      const { data } = await supabase
        .from("payment_events")
        .select("amount, payment_status")
        .eq("order_id", orderId);

      if (!alive) return;
      
      const sums = (data ?? []).reduce(
        (acc, row) => {
          const amt = Number(row.amount ?? 0);
          // We count specific states for the summary header
          if (row.payment_status === "paid" || row.payment_status === "captured") {
            acc.paid += amt;
          } else if (row.payment_status === "refunded" || row.payment_status === "processed") {
            acc.refunded += amt;
          }
          return acc;
        },
        { paid: 0, refunded: 0 }
      );

      setStats(sums);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [orderId, refreshKey]);

  const outstanding = total - stats.paid + stats.refunded;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
      <StatCard
        icon={<PlusCircle className="size-4 text-emerald-500" />}
        label="Total Paid"
        value={formatINR(stats.paid)}
        loading={loading}
      />
      <StatCard
        icon={<MinusCircle className="size-4 text-sky-500" />}
        label="Refunded"
        value={formatINR(stats.refunded)}
        loading={loading}
      />
      <StatCard
        icon={<Wallet className={`size-4 ${outstanding > 0 ? "text-amber-500" : "text-muted-foreground"}`} />}
        label="Outstanding"
        value={formatINR(outstanding)}
        loading={loading}
        highlight={outstanding > 0}
      />
    </div>
  );
}

function StatCard({ icon, label, value, loading, highlight }: { icon: React.ReactNode; label: string; value: string; loading: boolean; highlight?: boolean }) {
  return (
    <div className={`rounded-3xl border border-border/60 p-4 transition-all ${highlight ? "bg-amber-50/30 border-amber-100" : "bg-card"}`}>
      <div className="flex items-center gap-2 mb-1">
        {icon}
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
      </div>
      <div className={`text-xl font-serif font-medium tabular-nums ${highlight && Number(value.replace(/[^0-9.-]/g, "")) < 0 ? "text-emerald-600" : ""}`}>
        {loading ? <div className="h-7 w-24 animate-pulse rounded-lg bg-muted/60" /> : value}
      </div>
    </div>
  );
}
