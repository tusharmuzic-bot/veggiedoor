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
import DashboardView from "@/components/portfolio/dashboardView";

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

  return (
    <div className="space-y-8 p-4 lg:p-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="font-serif text-4xl">Dashboard Overview</h1>
          <div className="mt-4 flex flex-wrap gap-3">
            <div className="flex items-center gap-2 rounded-full border border-border bg-card/50 px-3 py-1.5 text-xs font-semibold shadow-sm">
              <ShoppingBag className="size-3.5 text-primary" />
              {s?.todayOrders ?? 0} orders today
            </div>
            {s && s.lowStock.length > 0 && (
              <div className="flex items-center gap-2 rounded-full border border-border bg-card/50 px-3 py-1.5 text-xs font-semibold shadow-sm text-rose-600">
                <AlertTriangle className="size-3.5" />
                {s.lowStock.length} items low on stock
              </div>
            )}
            <SyncHealthWidget />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Today's Revenue", value: formatINR(s?.revToday ?? 0), icon: IndianRupee, trend: s?.monthTrend },
          { label: "Active Orders", value: s?.pending ?? 0, icon: ClipboardList },
          { label: "Monthly Revenue", value: formatINR(s?.revMonth ?? 0), icon: TrendingUp, trend: s?.monthTrend },
          { label: "Total Customers", value: s?.customers ?? 0, icon: Users },
        ].map((stat, i) => (
          <div key={i} className="rounded-3xl border border-border/50 bg-card p-6 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center gap-3 mb-4">
              <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <stat.icon className="size-5" />
              </div>
              <span className="text-sm font-semibold text-muted-foreground">{stat.label}</span>
            </div>
            <div className="text-3xl font-serif">{stat.value}</div>
            {stat.trend && (
              <div className="mt-2 text-xs font-bold text-emerald-600">
                +{stat.trend}% vs last month
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="rounded-3xl border border-border/50 bg-card p-6 shadow-sm">
          <h3 className="mb-6 font-serif text-xl">Revenue Trend (14 Days)</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={s?.days ?? []}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-primary)" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="var(--color-primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                <Tooltip 
                  contentStyle={{ borderRadius: '1rem', border: '1px solid hsl(var(--border))', boxShadow: 'var(--shadow-soft)' }}
                />
                <Area type="monotone" dataKey="revenue" stroke="var(--color-primary)" fillOpacity={1} fill="url(#colorRev)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-3xl border border-border/50 bg-card p-6 shadow-sm">
          <h3 className="mb-6 font-serif text-xl">Order Status</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={s?.statusPie ?? []}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {s?.statusPie.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="rounded-3xl border border-border/50 bg-card p-6 shadow-sm">
          <h3 className="mb-4 font-serif text-xl">Recent Orders</h3>
          <div className="space-y-4">
            {s?.recent.map((order: any) => (
              <Link 
                key={order.id} 
                to="/admin/orders/$id" 
                params={{ id: order.id }} 
                search={{ tab: "details" } as any}
                className="flex items-center justify-between rounded-2xl border border-border/40 p-4 transition-colors hover:bg-muted/50"
              >
                <div>
                  <p className="text-sm font-bold">#{order.order_number}</p>
                  <p className="text-xs text-muted-foreground">{new Date(order.created_at).toLocaleString()}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold">{formatINR(order.total)}</p>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary">{order.status}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-border/50 bg-card p-6 shadow-sm">
          <h3 className="mb-4 font-serif text-xl">Low Stock Alerts</h3>
          <div className="space-y-4">
            {s?.lowStock.map((product: any) => (
              <div key={product.id} className="flex items-center justify-between rounded-2xl border border-border/40 p-4">
                <div>
                  <p className="text-sm font-bold">{product.name}</p>
                  <p className="text-xs text-rose-600">Only {product.stock} units left</p>
                </div>
                <Link to="/admin/products" className="text-xs font-bold text-primary hover:underline">Restock</Link>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

