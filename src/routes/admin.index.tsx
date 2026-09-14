import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { formatINR } from "@/lib/veggie-data";
import {
  Package,
  ClipboardList,
  Users,
  IndianRupee,
  TrendingUp,
  AlertTriangle,
  ShoppingBag,
  Clock,
  Search,
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { SyncHealthWidget } from "@/components/admin/SyncHealthWidget";

export const Route = createFileRoute("/admin/")({
  component: AdminDashboard,
  head: () => ({
    meta: [
      { title: "Dashboard · VeggieDoor Admin" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

function AdminDashboard() {
  const qc = useQueryClient();
  // Realtime: recalc revenue, AOV, and stage counts whenever an order changes.
  useEffect(() => {
    const ch = supabase
      .channel("admin-dashboard-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => {
        qc.invalidateQueries({ queryKey: ["admin-dashboard-stats"] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [qc]);
  const q = useQuery({
    queryKey: ["admin-dashboard-stats"],
    queryFn: async () => {
      const now = new Date();
      const startDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      const startWeek = new Date(now.getTime() - 7 * 86400000).toISOString();
      const startMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
      const startYear = new Date(now.getFullYear(), 0, 1).toISOString();

      const [orders, products, customers, lowStock, recent] = await Promise.all([
        supabase
          .from("orders")
          .select(
            "id, total, status, delivery_type, payment_status, created_at, items:order_items(product_id, product_name, quantity, line_total)",
          ),
        supabase.from("products").select("id, stock, is_active"),
        supabase.from("profiles").select("id"),
        supabase
          .from("products")
          .select("id, name, stock")
          .lt("stock", 10)
          .eq("is_active", true)
          .order("stock")
          .limit(6),
        supabase
          .from("orders")
          .select("id, order_number, total, status, created_at, address_snapshot")
          .order("created_at", { ascending: false })
          .limit(6),
      ]);
      const visits = await supabase
        .from("site_visits" as never)
        .select("visited_at, session_id")
        .gte("visited_at", startWeek);

      const os = orders.data ?? [];
      const rev = (from: string) =>
        os
          .filter((o) => o.created_at >= from && o.payment_status !== "refunded")
          .reduce((s, o) => s + Number(o.total || 0), 0);

      // 14-day revenue & orders trend
      const days: { day: string; revenue: number; orders: number }[] = [];
      for (let i = 13; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        const dayOrders = os.filter((o) => o.created_at.slice(0, 10) === key);
        days.push({
          day: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
          revenue: dayOrders.reduce((s, o) => s + Number(o.total || 0), 0),
          orders: dayOrders.length,
        });
      }

      const statusPie = [
        {
          name: "Pending",
          value: os.filter((o) => o.status === "pending").length,
          color: "hsl(38 92% 50%)",
        },
        {
          name: "Confirmed",
          value: os.filter((o) => o.status === "confirmed").length,
          color: "hsl(217 91% 60%)",
        },
        {
          name: "Delivered",
          value: os.filter((o) => o.status === "delivered").length,
          color: "hsl(142 71% 45%)",
        },
        {
          name: "Cancelled",
          value: os.filter((o) => o.status === "cancelled").length,
          color: "hsl(0 84% 60%)",
        },
      ].filter((s) => s.value > 0);

      // Top products
      const productAgg = new Map<string, { name: string; qty: number; revenue: number }>();
      for (const o of os) {
        for (const it of (
          o as unknown as {
            items?: { product_name: string; quantity: number; line_total: number }[];
          }
        ).items ?? []) {
          const cur = productAgg.get(it.product_name) ?? {
            name: it.product_name,
            qty: 0,
            revenue: 0,
          };
          cur.qty += Number(it.quantity || 0);
          cur.revenue += Number(it.line_total || 0);
          productAgg.set(it.product_name, cur);
        }
      }
      const topProducts = [...productAgg.values()]
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 6);

      // Visitors (last 7 days)
      const vs = (visits.data ?? []) as { visited_at: string; session_id: string | null }[];
      const visitorDays: { day: string; visits: number; sessions: number }[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        const daily = vs.filter((v) => v.visited_at.slice(0, 10) === key);
        visitorDays.push({
          day: d.toLocaleDateString("en-IN", { weekday: "short" }),
          visits: daily.length,
          sessions: new Set(daily.map((v) => v.session_id).filter(Boolean)).size,
        });
      }
      const totalSessions = new Set(vs.map((v) => v.session_id).filter(Boolean)).size;
      const weekOrders = os.filter((o) => o.created_at >= startWeek).length;
      const conversion = totalSessions > 0 ? (weekOrders / totalSessions) * 100 : 0;

      const prevWeek = new Date(now.getTime() - 14 * 86400000).toISOString();
      const prevWeekOrders = os.filter((o) => o.created_at >= prevWeek && o.created_at < startWeek).length;
      const weekTrend = prevWeekOrders > 0 ? ((weekOrders - prevWeekOrders) / prevWeekOrders) * 100 : 0;

      const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString();
      const prevMonthRev = rev(prevMonth) - rev(startMonth);
      const monthRev = rev(startMonth);
      const monthTrend = prevMonthRev > 0 ? ((monthRev - prevMonthRev) / prevMonthRev) * 100 : 0;

      return {
        todayOrders: os.filter((o) => o.created_at >= startDay).length,
        totalOrders: os.length,
        pending: os.filter((o) => o.status === "pending").length,
        confirmed: os.filter((o) => o.status === "confirmed").length,
        delivered: os.filter((o) => o.status === "delivered").length,
        cancelled: os.filter((o) => o.status === "cancelled").length,
        scheduled: os.filter((o) => o.delivery_type === "scheduled").length,
        instant: os.filter((o) => o.delivery_type === "instant").length,
        revToday: rev(startDay),
        revWeek: rev(startWeek),
        revMonth: rev(startMonth),
        revYear: rev(startYear),
        totalProducts: products.data?.length ?? 0,
        activeProducts: products.data?.filter((p) => p.is_active).length ?? 0,
        customers: customers.data?.length ?? 0,
        lowStock: lowStock.data ?? [],
        recent: recent.data ?? [],
        days,
        statusPie,
        topProducts,
        visitorDays,
        totalSessions,
        weekOrders,
        conversion,
        weekTrend: weekTrend.toFixed(0),
        monthTrend: monthTrend.toFixed(0),
      };
    },
  });

  const s = q.data;

  const navigate = useNavigate();

  return (
    <div>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl md:text-4xl font-normal tracking-[-0.02em]">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Live business snapshot — everything you need to run VeggieDoor.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="relative min-w-0 sm:max-w-sm">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search orders, products..."
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    const val = e.currentTarget.value.trim();
                    if (val) navigate({ to: "/admin/orders", search: { q: val } } as any);
                  }
                }}
                className="w-full rounded-full border border-border bg-background py-2 pl-9 pr-3 text-sm focus:ring-2 focus:ring-primary/20 outline-none"
              />
            </div>
            <Link 
              to="/admin/orders"
              search={{ q: "", page: 1, sortBy: "created_at", sortOrder: "desc", from: "", to: "", payment_status: "all", orderId: undefined }}
              className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-full bg-primary/10 px-4 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/20"
            >
              Order Management
            </Link>
          </div>
        </div>
        <div className="hidden sm:block">
          <SyncHealthWidget />
        </div>
      </div>

      <div className="mb-4 sm:hidden">
        <SyncHealthWidget />
      </div>

      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 md:grid-cols-4">
        <Stat
          icon={IndianRupee}
          label="Revenue today"
          value={s ? formatINR(s.revToday) : "—"}
          sub={s ? `${s.todayOrders} orders today` : ""}
          accent
          trend={s ? { value: "Live", positive: true } : undefined}
        />
        <Stat
          icon={TrendingUp}
          label="Revenue this week"
          value={s ? formatINR(s.revWeek) : "—"}
          trend={s ? { value: `${s.weekTrend}%`, positive: Number(s.weekTrend) >= 0 } : undefined}
        />
        <Stat
          icon={TrendingUp}
          label="This month"
          value={s ? formatINR(s.revMonth) : "—"}
          trend={s ? { value: `${s.monthTrend}%`, positive: Number(s.monthTrend) >= 0 } : undefined}
        />
        <Stat
          icon={TrendingUp}
          label="This year"
          value={s ? formatINR(s.revYear) : "—"}
          trend={s ? { value: "YTD", positive: true } : undefined}
        />

        <Stat
          icon={ClipboardList}
          label="Total orders"
          value={s ? String(s.totalOrders) : "—"}
          sub="Lifetime"
        />
        <Stat
          icon={Clock}
          label="Pending / Confirmed"
          value={s ? String(s.pending + s.confirmed) : "—"}
          sub="Immediate action needed"
          accent={s ? s.pending + s.confirmed > 0 : false}
        />
        <Stat icon={ShoppingBag} label="Delivered" value={s ? String(s.delivered) : "—"} sub="Completed" />
        <Stat
          icon={AlertTriangle}
          label="Cancelled"
          value={s ? String(s.cancelled) : "—"}
          sub="Loss events"
        />

        <Stat
          icon={Package}
          label="Products"
          value={s ? `${s.activeProducts}/${s.totalProducts}` : "—"}
          sub="Active / Total catalog"
        />
        <Stat icon={Users} label="Customers" value={s ? String(s.customers) : "—"} sub="Total base" />
        <Stat
          icon={Clock}
          label="Scheduled"
          value={s ? String(s.scheduled) : "—"}
          sub="Future fulfillment"
        />
        <Stat
          icon={ShoppingBag}
          label="Instant"
          value={s ? String(s.instant) : "—"}
          sub="Express delivery"
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="rounded-3xl border border-border/60 bg-card p-4 sm:p-5 lg:col-span-2 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-serif text-xl">Revenue Growth</h2>
              <p className="text-xs text-muted-foreground">Historical trend analysis (14 days)</p>
            </div>
            <div className="shrink-0 text-[10px] font-bold uppercase tracking-widest text-muted-foreground bg-muted px-2 py-1 rounded">
              Currency: INR
            </div>
          </div>

          <div className="h-64 min-w-0 w-full sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={s?.days ?? []} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis 
                  dataKey="day" 
                  stroke="hsl(var(--muted-foreground))" 
                  fontSize={10} 
                  tickLine={false}
                  axisLine={false}
                  dy={10}
                />
                <YAxis 
                  stroke="hsl(var(--muted-foreground))" 
                  fontSize={10} 
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `₹${val >= 1000 ? (val/1000).toFixed(1) + 'k' : val}`}
                />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 12,
                    boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)",
                    fontSize: "12px"
                  }}
                  formatter={(val: number) => [formatINR(val), "Revenue"]}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="hsl(var(--primary))"
                  fill="url(#rev)"
                  strokeWidth={3}
                  animationDuration={1500}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-3xl border border-border/60 bg-card p-4 sm:p-5 shadow-sm">
          <h2 className="mb-4 font-serif text-xl">Visitor Traffic</h2>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-baseline gap-2">
              <span className="font-serif text-3xl tabular-nums">{s?.totalSessions ?? 0}</span>
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Sessions</span>
            </div>
            <div className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
              {s?.conversion.toFixed(1) ?? "0.0"}% Conv.
            </div>
          </div>
          <div className="h-52 min-w-0 sm:h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={s?.visitorDays ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis 
                  dataKey="day" 
                  stroke="hsl(var(--muted-foreground))" 
                  fontSize={10} 
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis 
                  stroke="hsl(var(--muted-foreground))" 
                  fontSize={10} 
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 12,
                    boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="visits"
                  stroke="hsl(var(--primary))"
                  strokeWidth={3}
                  dot={{ r: 4, fill: "hsl(var(--primary))", strokeWidth: 2, stroke: "white" }}
                  activeDot={{ r: 6, strokeWidth: 0 }}
                />
                <Line
                  type="monotone"
                  dataKey="sessions"
                  stroke="hsl(217 91% 60%)"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-3xl border border-border/60 bg-card p-4 sm:p-5">
          <h2 className="mb-3 font-serif text-xl">Order status</h2>
          <div className="h-52 min-w-0 sm:h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={s?.statusPie ?? []}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={2}
                >
                  {(s?.statusPie ?? []).map((e, i) => (
                    <Cell key={i} fill={e.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-wrap justify-center gap-3 text-xs">
            {(s?.statusPie ?? []).map((p) => (
              <span key={p.name} className="flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ background: p.color }} /> {p.name} (
                {p.value})
              </span>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-border/60 bg-card p-4 sm:p-5 lg:col-span-2 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="min-w-0 font-serif text-xl">Top Products by Revenue</h2>
            <Link to="/admin/products" className="shrink-0 text-xs font-semibold text-primary hover:underline">
              View All Products
            </Link>
          </div>

          <div className="h-56 min-w-0 sm:h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={s?.topProducts ?? []} margin={{ top: 5, right: 10, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis
                  dataKey="name"
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={10}
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis 
                  stroke="hsl(var(--muted-foreground))" 
                  fontSize={10} 
                  tickLine={false} 
                  axisLine={false}
                  tickFormatter={(val) => `₹${val}`}
                />
                <Tooltip
                  cursor={{ fill: 'hsl(var(--primary) / 0.05)' }}
                  contentStyle={{
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 12,
                    boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)",
                  }}
                  formatter={(val: number) => [formatINR(val), "Revenue"]}
                />
                <Bar 
                  dataKey="revenue" 
                  fill="hsl(var(--primary))" 
                  radius={[6, 6, 0, 0]} 
                  barSize={40}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-3xl border border-border/60 bg-card p-4 sm:p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2">
            <h2 className="min-w-0 font-serif text-xl">Recent Orders</h2>
            <Link to="/admin/orders" search={{ q: "", page: 1, sortBy: "created_at", sortOrder: "desc", from: "", to: "", payment_status: "all", orderId: undefined }} className="shrink-0 text-xs font-semibold text-primary hover:underline">
              View All
            </Link>
          </div>

          {s?.recent.length === 0 ? (
            <div className="py-8 text-center">
              <ClipboardList className="mx-auto size-8 text-muted-foreground/30" />
              <p className="mt-2 text-sm text-muted-foreground">No orders yet.</p>
            </div>
          ) : (
            <ul className="divide-y divide-border/40">
              {s?.recent.map((o) => {
                const addr = o.address_snapshot as { recipient_name?: string } | null;
                return (
                  <li key={o.id} className="group flex items-center justify-between gap-3 py-3 transition-colors hover:bg-muted/30">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold tracking-tight">{o.order_number}</p>
                      <p className="truncate text-[10px] font-medium text-muted-foreground">
                        {addr?.recipient_name ?? "Guest"} · {new Date(o.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-bold tabular-nums text-primary">{formatINR(Number(o.total))}</p>
                      <div className="mt-0.5 flex justify-end">
                        <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                          o.status === 'delivered' ? 'bg-emerald-500/10 text-emerald-600' : 
                          o.status === 'pending' ? 'bg-amber-500/10 text-amber-600' :
                          o.status === 'cancelled' ? 'bg-red-500/10 text-red-600' :
                          'bg-primary/10 text-primary'
                        }`}>
                          {o.status.replace(/_/g, " ")}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-3xl border border-border/60 bg-card p-4 sm:p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2">
            <h2 className="flex min-w-0 items-center gap-2 font-serif text-xl">
              <AlertTriangle className="size-4 shrink-0 text-amber-500" /> Inventory Alerts
            </h2>
            <Link to="/admin/bulk" className="shrink-0 text-xs font-semibold text-primary hover:underline">
              Restock
            </Link>
          </div>

          {s?.lowStock.length === 0 ? (
            <div className="py-8 text-center">
              <Package className="mx-auto size-8 text-emerald-500/20" />
              <p className="mt-2 text-sm text-muted-foreground">All products well stocked.</p>
            </div>
          ) : (
            <ul className="divide-y divide-border/40">
              {s?.lowStock.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-muted/30">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="size-2 shrink-0 rounded-full bg-amber-500" />
                    <span className="truncate text-sm font-bold tracking-tight">{p.name}</span>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase">Stock:</span>
                    <span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-[11px] font-black text-amber-600 tabular-nums">
                      {p.stock}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  sub,
  accent,
  trend,
}: {
  icon: typeof Package;
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
  trend?: { value: string; positive: boolean };
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border p-4 transition-all hover:shadow-md ${accent ? "border-primary/40 bg-primary/5" : "border-border/60 bg-card"}`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        <Icon className={`size-4 ${accent ? "text-primary" : "text-muted-foreground"}`} />
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <p className="font-serif text-2xl font-medium tabular-nums">{value}</p>
        {trend && (
          <span
            className={`text-[10px] font-bold ${trend.positive ? "text-emerald-600" : "text-amber-600"}`}
          >
            {trend.positive ? "↑" : "↓"} {trend.value}
          </span>
        )}
      </div>
      {sub && <p className="mt-1 text-[10px] font-medium text-muted-foreground">{sub}</p>}
      {accent && (
        <div className="absolute bottom-0 left-0 h-1 w-full bg-primary/20" />
      )}
    </div>
  );
}
