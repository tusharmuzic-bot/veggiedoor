import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Loader2, ClipboardList, Search, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatINR } from "@/lib/veggie-data";
import { paymentLabel } from "@/lib/razorpay-settlement";

export const Route = createFileRoute("/admin/orders")({
  validateSearch: (search: Record<string, unknown>) => ({
    q: (search.q as string) || "",
  }),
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
  address_snapshot: Record<string, string> & {
    name?: string;
    recipient_name?: string;
    phone?: string;
  };
};

const STATUSES = [
  "pending",
  "confirmed",
  "preparing",
  "packed",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "refunded",
] as const;

function AdminOrders() {
  const { q: initialSearch } = useSearch({ from: "/admin/orders" });
  const qc = useQueryClient();
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState(initialSearch || "");

  const q = useQuery({
    queryKey: ["admin-orders", filter],
    queryFn: async () => {
      let query = supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-orders"] });
      toast.success("Status updated");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const filtered = useMemo(() => {
    const list = q.data ?? [];
    const term = search.trim().toLowerCase();
    if (!term) return list;
    return list.filter((o) => {
      const name = (
        o.address_snapshot?.name ||
        o.address_snapshot?.recipient_name ||
        ""
      ).toLowerCase();
      const phone = (o.address_snapshot?.phone || "").toLowerCase();
      return (
        o.order_number?.toLowerCase().includes(term) ||
        name.includes(term) ||
        phone.includes(term) ||
        o.id.toLowerCase().includes(term)
      );
    });
  }, [q.data, search]);

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl">Orders ({filtered.length})</h2>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, name, phone…"
            className="w-64 rounded-full border border-border bg-background py-2 pl-9 pr-3 text-sm"
          />
        </div>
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
        <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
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
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filtered.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-foreground">{o.order_number}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(o.created_at).toLocaleString()}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {o.address_snapshot?.name || o.address_snapshot?.recipient_name || "—"}
                    <p className="text-xs">
                      {o.address_snapshot?.phone}
                      {o.address_snapshot?.city ? ` · ${o.address_snapshot.city}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3 capitalize text-muted-foreground">{o.delivery_type}</td>
                  <td className="px-4 py-3 tabular-nums text-foreground">
                    {formatINR(Number(o.total))}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${o.payment_status === "paid" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}
                    >
                      {paymentLabel(o)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={o.status}
                      onChange={(e) => setStatus.mutate({ id: o.id, status: e.target.value })}
                      className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold capitalize"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s.replace(/_/g, " ")}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to="/admin/orders/$id"
                      params={{ id: o.id }}
                      className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
                    >
                      Open <ExternalLink className="size-3" />
                    </Link>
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
