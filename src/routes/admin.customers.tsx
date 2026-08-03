import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Users, Loader2 } from "lucide-react";
import { useState } from "react";
import { formatINR } from "@/lib/veggie-data";

export const Route = createFileRoute("/admin/customers")({
  component: AdminCustomers,
});

type Row = {
  id: string;
  display_name: string | null;
  phone: string | null;
  created_at: string;
  orders: number;
  spend: number;
  last_order: string | null;
};

function AdminCustomers() {
  const [search, setSearch] = useState("");
  const q = useQuery({
    queryKey: ["admin-customers"],
    queryFn: async () => {
      const [{ data: profiles }, { data: orders }] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, display_name, phone, created_at")
          .order("created_at", { ascending: false })
          .limit(500),
        supabase.from("orders").select("user_id, total, created_at, payment_status").limit(2000),
      ]);
      const grouped = new Map<string, { orders: number; spend: number; last: string | null }>();
      (orders ?? []).forEach((o) => {
        const g = grouped.get(o.user_id) ?? { orders: 0, spend: 0, last: null };
        g.orders += 1;
        if (o.payment_status !== "refunded") g.spend += Number(o.total || 0);
        if (!g.last || o.created_at > g.last) g.last = o.created_at;
        grouped.set(o.user_id, g);
      });
      return (profiles ?? []).map<Row>((p) => {
        const g = grouped.get(p.id);
        return { ...p, orders: g?.orders ?? 0, spend: g?.spend ?? 0, last_order: g?.last ?? null };
      });
    },
  });

  const rows = (q.data ?? []).filter((r) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return r.display_name?.toLowerCase().includes(s) || r.phone?.toLowerCase().includes(s);
  });

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl">Customers ({q.data?.length ?? 0})</h2>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or phone…"
          className="rounded-full border border-border bg-background px-4 py-2 text-sm"
        />
      </div>
      {q.isLoading ? (
        <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground">
          <Users className="mx-auto size-8 text-primary" />
          <p className="mt-2">No customers match.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-border/60 bg-card">
          <table className="min-w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Name</th>
                <th className="px-4 py-3 text-left">Phone</th>
                <th className="px-4 py-3 text-left">Orders</th>
                <th className="px-4 py-3 text-left">Spend</th>
                <th className="px-4 py-3 text-left">Last order</th>
                <th className="px-4 py-3 text-left">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-semibold">{r.display_name ?? "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{r.phone ?? "—"}</td>
                  <td className="px-4 py-3 tabular-nums">{r.orders}</td>
                  <td className="px-4 py-3 tabular-nums">{formatINR(r.spend)}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {r.last_order ? new Date(r.last_order).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {new Date(r.created_at).toLocaleDateString()}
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
