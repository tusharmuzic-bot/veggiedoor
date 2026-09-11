import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Fragment, useMemo, useState } from "react";
import { Loader2, Ticket } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin/coupon-usage")({
  component: AdminCouponUsage,
  head: () => ({
    meta: [
      { title: "Coupon Usage · VeggieDoor Admin" },
      { name: "description", content: "Audit coupon redemptions and customer usage." },
      { property: "og:title", content: "Coupon Usage · VeggieDoor Admin" },
      { property: "og:description", content: "Audit coupon redemptions and customer usage." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

type Redemption = {
  id: string;
  user_id: string | null;
  coupon_id: string | null;
  order_id: string | null;
  discount_amount: number | null;
  redeemed_at: string | null;
};

const money = (n: number) => `₹${(Math.round(n * 100) / 100).toLocaleString("en-IN")}`;

function AdminCouponUsage() {
  const [expanded, setExpanded] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["admin-coupon-usage"],
    queryFn: async () => {
      const [{ data: reds, error: rErr }, { data: coups, error: cErr }] = await Promise.all([
        supabase
          .from("coupon_redemptions" as never)
          .select("*")
          .order("redeemed_at", { ascending: false })
          .limit(2000),
        supabase.from("coupons" as never).select("id, code, description"),
      ]);
      if (rErr) throw rErr;
      if (cErr) throw cErr;
      const codeById = new Map(
        ((coups ?? []) as unknown as Array<{ id: string; code: string }>).map((c) => [c.id, c.code]),
      );
      return { redemptions: (reds ?? []) as unknown as Redemption[], codeById };
    },
  });

  const rows = useMemo(() => {
    if (!q.data) return [];
    const map = new Map<
      string,
      {
        code: string;
        count: number;
        total: number;
        customers: Map<string, { count: number; total: number }>;
        last: string | null;
      }
    >();
    for (const r of q.data.redemptions) {
      const key = r.coupon_id ?? "unknown";
      const code = q.data.codeById.get(key) ?? "(deleted coupon)";
      const entry = map.get(key) ?? {
        code,
        count: 0,
        total: 0,
        customers: new Map<string, { count: number; total: number }>(),
        last: null,
      };
      const amount = Number(r.discount_amount ?? 0);
      entry.count += 1;
      entry.total += amount;
      if (!entry.last || (r.redeemed_at ?? "") > entry.last) entry.last = r.redeemed_at;
      const cu = r.user_id ?? "guest";
      const c = entry.customers.get(cu) ?? { count: 0, total: 0 };
      c.count += 1;
      c.total += amount;
      entry.customers.set(cu, c);
      map.set(key, entry);
    }
    return Array.from(map.entries())
      .map(([id, v]) => ({ id, ...v }))
      .sort((a, b) => b.total - a.total);
  }, [q.data]);

  const grandTotal = rows.reduce((s, r) => s + r.total, 0);
  const grandCount = rows.reduce((s, r) => s + r.count, 0);

  return (
    <section>
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <h2 className="min-w-0 font-serif text-2xl">Coupon usage</h2>
        <div className="flex min-w-0 gap-2 overflow-x-auto pb-1 text-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <span className="rounded-full bg-muted px-3 py-1.5">
            {grandCount} redemption{grandCount === 1 ? "" : "s"}
          </span>
          <span className="rounded-full bg-primary/10 px-3 py-1.5 font-semibold text-primary">
            {money(grandTotal)} discount given
          </span>
        </div>
      </div>

      {q.isLoading ? (
        <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      ) : q.error ? (
        <div className="rounded-3xl border border-destructive/30 bg-card p-6 text-sm text-destructive">
          {(q.error as Error).message}
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground">
          <Ticket className="mx-auto size-8 text-primary" />
          <p className="mt-2">No coupons have been used yet.</p>
        </div>
      ) : (
        <>
          <div className="grid gap-3 md:hidden">
            {rows.map((r) => (
              <article key={r.id} className="rounded-2xl border border-border/60 bg-card p-4">
                <button
                  type="button"
                  onClick={() => setExpanded(expanded === r.id ? null : r.id)}
                  aria-expanded={expanded === r.id}
                  className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-start gap-3 text-left"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-mono text-sm font-bold tracking-wider">{r.code}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {r.count} use{r.count === 1 ? "" : "s"} · {r.customers.size} customer{r.customers.size === 1 ? "" : "s"}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      Last used {r.last ? new Date(r.last).toLocaleDateString() : "—"}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-sm font-semibold text-primary">{money(r.total)}</span>
                </button>
                {expanded === r.id ? (
                  <div className="mt-4 border-t border-border/60 pt-3">
                    <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Per-customer usage</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {Array.from(r.customers.entries())
                        .sort((a, b) => b[1].total - a[1].total)
                        .map(([uid, c]) => (
                          <div key={uid} className="min-w-0 rounded-xl bg-muted/50 px-3 py-2">
                            <p className="truncate font-mono text-xs text-muted-foreground">{uid === "guest" ? "Guest" : uid.slice(0, 8)}</p>
                            <p className="text-sm">Used {c.count}× · {money(c.total)}</p>
                          </div>
                        ))}
                    </div>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
          <div className="hidden overflow-x-auto rounded-3xl border border-border/60 bg-card md:block">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-5 py-3">Coupon</th>
                <th className="px-5 py-3">Times used</th>
                <th className="px-5 py-3">Customers</th>
                <th className="px-5 py-3">Total discount</th>
                <th className="px-5 py-3">Last used</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <Fragment key={r.id}>
                  <tr
                    onClick={() => setExpanded(expanded === r.id ? null : r.id)}
                    className="cursor-pointer border-t border-border/60 hover:bg-muted/40"
                  >
                    <td className="px-5 py-3 font-mono font-bold tracking-wider">{r.code}</td>
                    <td className="px-5 py-3">{r.count}</td>
                    <td className="px-5 py-3">{r.customers.size}</td>
                    <td className="px-5 py-3 font-semibold">{money(r.total)}</td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {r.last ? new Date(r.last).toLocaleString() : "—"}
                    </td>
                  </tr>
                  {expanded === r.id && (
                    <tr className="border-t border-border/60 bg-muted/20">
                      <td colSpan={5} className="px-5 py-4">
                        <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                          Per-customer usage
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {Array.from(r.customers.entries())
                            .sort((a, b) => b[1].total - a[1].total)
                            .map(([uid, c]) => (
                              <div
                                key={uid}
                                className="rounded-xl border border-border/60 bg-card px-3 py-2"
                              >
                                <p className="font-mono text-xs text-muted-foreground">
                                  {uid === "guest" ? "Guest" : uid.slice(0, 8)}
                                </p>
                                <p className="text-sm">
                                  Used {c.count}× · {money(c.total)}
                                </p>
                              </div>
                            ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
          </div>
        </>
      )}
    </section>
  );
}
