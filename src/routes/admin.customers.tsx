import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Users, Loader2, Plus, X, UserPlus, Check } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { formatINR } from "@/lib/veggie-data";
import { listAdminCustomers, createTestCustomer, type AdminCustomerRow } from "@/lib/admin-customers.functions";

export const Route = createFileRoute("/admin/customers")({
  component: AdminCustomers,
});

type Row = AdminCustomerRow;

function AdminCustomers() {
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const fetchCustomers = useServerFn(listAdminCustomers);
  const q = useQuery({ queryKey: ["admin-customers"], queryFn: () => fetchCustomers() });

  const rows = ((q.data ?? []) as Row[]).filter((r) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      r.name?.toLowerCase().includes(s) ||
      r.email?.toLowerCase().includes(s) ||
      r.phone?.toLowerCase().includes(s)
    );
  });

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl">Customers ({q.data?.length ?? 0})</h2>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email or phone…"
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
                <th className="px-4 py-3 text-left">Email</th>
                <th className="px-4 py-3 text-left">Phone</th>
                <th className="px-4 py-3 text-left">Orders</th>
                <th className="px-4 py-3 text-left">Spend</th>
                <th className="px-4 py-3 text-left">Last order</th>
                <th className="px-4 py-3 text-left">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {rows.map((r) => (
                <tr
                  key={r.id}
                  onClick={() => navigate({ to: "/admin/customers/$id", params: { id: r.id } })}
                  className="cursor-pointer transition-colors hover:bg-muted/20"
                >
                  <td className="px-4 py-3 font-semibold">{r.name ?? "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{r.email ?? "—"}</td>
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
