import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2, ClipboardList } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatINR } from "@/lib/veggie-data";

export const Route = createFileRoute("/_authenticated/admin/orders")({
  component: AdminOrders,
});

type Order = {
  id: string;
  order_number: string;
  status: string;
  total: number;
  delivery_type: string;
  payment_status: string;
  created_at: string;
  address_snapshot: Record<string, string>;
};

const STATUSES = ["pending", "confirmed", "packed", "out_for_delivery", "delivered", "cancelled"] as const;

function AdminOrders() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<string>("all");

  const q = useQuery({
    queryKey: ["admin-orders", filter],
    queryFn: async () => {
      let query = supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(200);
      if (filter !== "all") query = query.eq("status", filter);
      const { data, error } = await query;
      if (error) throw error;
      return data as Order[];
    },
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("orders").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-orders"] }); toast.success("Status updated"); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl">Orders ({q.data?.length ?? 0})</h2>
        <div className="flex gap-1 overflow-x-auto rounded-full border border-border/60 bg-card p-1">
          {(["all", ...STATUSES] as const).map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${filter === s ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              {s.replace(/_/g, " ")}
            </button>
          ))}
        </div>
      </div>

      {q.isLoading ? (
        <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
      ) : q.data?.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground">
          <ClipboardList className="mx-auto size-8 text-primary" />
          <p className="mt-2">No orders match this filter.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-border/60 bg-card">
          <table className="min-w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Order</th>
                <th className="px-4 py-3 text-left">Recipient</th>
                <th className="px-4 py-3 text-left">Delivery</th>
                <th className="px-4 py-3 text-left">Total</th>
                <th className="px-4 py-3 text-left">Payment</th>
                <th className="px-4 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {q.data?.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-foreground">{o.order_number}</p>
                    <p className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleString()}</p>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {o.address_snapshot?.recipient_name ?? "—"}
                    <p className="text-xs">{o.address_snapshot?.city}</p>
                  </td>
                  <td className="px-4 py-3 capitalize text-muted-foreground">{o.delivery_type}</td>
                  <td className="px-4 py-3 tabular-nums text-foreground">{formatINR(Number(o.total))}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${o.payment_status === "paid" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                      {o.payment_status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={o.status}
                      onChange={(e) => setStatus.mutate({ id: o.id, status: e.target.value })}
                      className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold capitalize"
                    >
                      {STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}