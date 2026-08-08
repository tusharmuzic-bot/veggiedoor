// Admin customer record: identity, lifetime stats and the full, persistent
// order history straight from the database (no session-only state).
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Loader2, Mail, Phone, MapPin, Calendar, User } from "lucide-react";
import { formatINR } from "@/lib/veggie-data";
import { getAdminCustomerDetail } from "@/lib/admin-customers.functions";

export const Route = createFileRoute("/admin/customers/$id")({
  component: AdminCustomerDetailPage,
});

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-4">
      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-lg font-bold tabular-nums text-foreground">{value}</p>
    </div>
  );
}

function AdminCustomerDetailPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const fetchDetail = useServerFn(getAdminCustomerDetail);
  const q = useQuery({
    queryKey: ["admin-customer-detail", id],
    queryFn: () => fetchDetail({ data: { userId: id } }),
  });

  if (q.isLoading) {
    return (
      <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-24">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (q.error || !q.data) {
    return (
      <div className="rounded-3xl border border-destructive/30 bg-card p-10 text-center">
        <p className="font-semibold text-destructive">
          {(q.error as Error)?.message ?? "Customer not found"}
        </p>
        <button
          onClick={() => q.refetch()}
          className="mt-3 rounded-full border border-border px-4 py-2 text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  const c = q.data;
  return (
    <section className="space-y-6">
      <Link
        to="/admin/customers"
        className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" /> Customers
      </Link>

      <div className="rounded-3xl border border-border/60 bg-card p-6">
        <div className="flex items-start gap-4">
          <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
            <User className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-serif text-2xl">{c.name ?? "Customer"}</h2>
            <div className="mt-2 grid gap-1 text-sm text-muted-foreground sm:grid-cols-2">
              <span className="inline-flex items-center gap-2">
                <Mail className="size-3.5" /> {c.email ?? "—"}
              </span>
              <span className="inline-flex items-center gap-2">
                <Phone className="size-3.5" /> {c.phone ?? "—"}
              </span>
              <span className="inline-flex items-center gap-2">
                <Calendar className="size-3.5" /> Joined{" "}
                {c.created_at ? new Date(c.created_at).toLocaleDateString() : "—"}
              </span>
              <span className="inline-flex items-center gap-2">
                <Calendar className="size-3.5" /> Last activity{" "}
                {c.lastActivity ? new Date(c.lastActivity).toLocaleString() : "—"}
              </span>
              <span className="inline-flex items-start gap-2 sm:col-span-2">
                <MapPin className="mt-0.5 size-3.5 shrink-0" /> {c.defaultAddress ?? "No address"}
              </span>
              <span className="font-mono text-[11px] sm:col-span-2">ID {c.id}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total orders" value={c.stats.orders} />
        <Stat label="Total spent" value={formatINR(c.stats.spend)} />
        <Stat label="Average order" value={formatINR(c.stats.avgOrder)} />
        <Stat
          label="Last order"
          value={c.stats.lastOrder ? new Date(c.stats.lastOrder).toLocaleDateString() : "—"}
        />
        <Stat label="Active" value={c.stats.active} />
        <Stat label="Delivered" value={c.stats.delivered} />
        <Stat label="Cancelled" value={c.stats.cancelled} />
        <Stat label="Refunded" value={c.stats.refunded} />
      </div>

      <div className="overflow-hidden rounded-3xl border border-border/60 bg-card">
        <div className="border-b border-border/60 px-5 py-4">
          <h3 className="font-semibold">Order history ({c.history.length})</h3>
        </div>
        {c.history.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">No orders yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">Order</th>
                  <th className="px-4 py-3 text-left">Date &amp; time</th>
                  <th className="px-4 py-3 text-left">Products</th>
                  <th className="px-4 py-3 text-left">Total</th>
                  <th className="px-4 py-3 text-left">Payment</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Delivery</th>
                  <th className="px-4 py-3 text-left">Coupon</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {c.history.map((o) => (
                  <tr
                    key={o.id}
                    onClick={() =>
                      navigate({
                        to: "/admin/orders/$id",
                        params: { id: o.id },
                        search: { q: "" } as never,
                      })
                    }
                    className="cursor-pointer transition-colors hover:bg-muted/20"
                  >
                    <td className="px-4 py-3 font-semibold">{o.order_number}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {new Date(o.created_at).toLocaleString()}
                    </td>
                    <td className="max-w-[16rem] truncate px-4 py-3 text-muted-foreground">
                      {o.items.join(", ") || "—"}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{formatINR(Number(o.total ?? 0))}</td>
                    <td className="px-4 py-3 text-muted-foreground">{o.payment_status ?? "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground">{o.status}</td>
                    <td className="px-4 py-3 text-muted-foreground">{o.delivery_type ?? "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {o.coupon_code ?? "No coupon"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}