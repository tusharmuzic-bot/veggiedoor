import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Heart, Loader2, TrendingUp, Users, ShoppingBag, Package } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getProduct } from "@/lib/veggie-data";

export const Route = createFileRoute("/admin/wishlist")({
  component: AdminWishlist,
});

type WishRow = { id: string; user_id: string; product_slug: string; created_at: string };
type OrderItemRow = {
  order_id: string;
  product_slug: string;
  orders: { user_id: string | null } | null;
};

function AdminWishlist() {
  const q = useQuery({
    queryKey: ["admin-wishlist-analytics"],
    queryFn: async () => {
      const [{ data: wishes }, { data: items }] = await Promise.all([
        supabase
          .from("wishlist_items")
          .select("id, user_id, product_slug, created_at")
          .order("created_at", { ascending: false })
          .limit(5000),
        supabase
          .from("order_items")
          .select("order_id, product_slug, orders!inner(user_id)")
          .limit(10000),
      ]);
      return {
        wishes: (wishes ?? []) as WishRow[],
        items: (items ?? []) as unknown as OrderItemRow[],
      };
    },
  });

  if (q.isLoading) {
    return (
      <section>
        <h2 className="font-serif text-2xl mb-4">Wishlist analytics</h2>
        <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      </section>
    );
  }

  const wishes = q.data?.wishes ?? [];
  const items = q.data?.items ?? [];

  // Build (user, slug) set of purchased items for conversion analysis.
  const purchasedByUser = new Set<string>();
  for (const it of items) {
    const uid = it.orders?.user_id;
    if (uid && it.product_slug) purchasedByUser.add(`${uid}::${it.product_slug}`);
  }

  // Per-product counters.
  const byProduct = new Map<string, { adds: number; converted: number }>();
  const userWishSet = new Set<string>();
  for (const w of wishes) {
    userWishSet.add(w.user_id);
    const g = byProduct.get(w.product_slug) ?? { adds: 0, converted: 0 };
    g.adds += 1;
    if (purchasedByUser.has(`${w.user_id}::${w.product_slug}`)) g.converted += 1;
    byProduct.set(w.product_slug, g);
  }

  const totalAdds = wishes.length;
  const totalConverted = Array.from(byProduct.values()).reduce((n, g) => n + g.converted, 0);
  const conversionPct = totalAdds > 0 ? Math.round((totalConverted / totalAdds) * 1000) / 10 : 0;
  const uniqueUsers = userWishSet.size;

  // Recent activity window
  const now = Date.now();
  const dayAdds = wishes.filter((w) => now - new Date(w.created_at).getTime() < 86400_000).length;
  const weekAdds = wishes.filter(
    (w) => now - new Date(w.created_at).getTime() < 7 * 86400_000,
  ).length;

  const topProducts = Array.from(byProduct.entries())
    .map(([slug, g]) => ({
      slug,
      name: getProduct(slug)?.name ?? slug,
      adds: g.adds,
      converted: g.converted,
      rate: g.adds > 0 ? Math.round((g.converted / g.adds) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.adds - a.adds)
    .slice(0, 25);

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl">Wishlist analytics</h2>
        <p className="text-xs text-muted-foreground">
          Live from <code className="rounded bg-muted px-1">wishlist_items</code>. Conversion =
          wishlist item later purchased by the same customer.
        </p>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          icon={Heart}
          label="Items saved"
          value={totalAdds.toLocaleString("en-IN")}
          hint={`${dayAdds} today · ${weekAdds} this week`}
        />
        <Stat
          icon={Users}
          label="Customers with wishlist"
          value={uniqueUsers.toLocaleString("en-IN")}
          hint="Unique users"
        />
        <Stat
          icon={ShoppingBag}
          label="Wishlist → basket"
          value={totalConverted.toLocaleString("en-IN")}
          hint={`${conversionPct}% conversion`}
        />
        <Stat
          icon={TrendingUp}
          label="Unique products saved"
          value={byProduct.size.toLocaleString("en-IN")}
          hint="Distinct SKUs"
        />
      </div>

      {topProducts.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground">
          <Package className="mx-auto size-8 text-primary" />
          <p className="mt-2">No wishlist activity yet.</p>
          <p className="text-xs">
            Once customers start saving items, top products and conversion will appear here.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-border/60 bg-card">
          <table className="min-w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Product</th>
                <th className="px-4 py-3 text-left">Saves</th>
                <th className="px-4 py-3 text-left">Converted</th>
                <th className="px-4 py-3 text-left">Conversion rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {topProducts.map((p) => (
                <tr key={p.slug}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{p.name}</p>
                    <p className="text-xs text-muted-foreground">{p.slug}</p>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{p.adds}</td>
                  <td className="px-4 py-3 tabular-nums">{p.converted}</td>
                  <td className="px-4 py-3 tabular-nums">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${p.rate >= 25 ? "bg-primary/10 text-primary" : p.rate > 0 ? "bg-amber-500/10 text-amber-600" : "bg-muted text-muted-foreground"}`}
                    >
                      {p.rate}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-4 text-xs text-muted-foreground">
        Note: add/remove/share events are not currently logged — this view shows the live wishlist
        state and the "wishlist → order" conversion. To track add/remove/share as time-series
        events, we'd need a dedicated events table.
      </p>
    </section>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-4">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
        <Icon className="size-4 text-primary" /> {label}
      </div>
      <p className="mt-2 font-serif text-2xl">{value}</p>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}
