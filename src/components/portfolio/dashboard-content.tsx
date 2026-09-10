import {
  AlarmClock,
  ArrowRight,
  Download,
  Plus,
  SlidersHorizontal,
  TriangleAlert,
  Search,
  ShoppingCart,
  TrendingUp,
  Package,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatsGrid } from "./stats";
import { PolicyCard } from "./policy-card";
import { policies } from "./data"; 
import { ActivityFeed, RiskPanel, UpcomingRenewals } from "./lower-panels";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Link, useNavigate } from "@tanstack/react-router";
import { SyncHealthWidget } from "@/components/admin/SyncHealthWidget";
import { Skeleton } from "@/components/ui/skeleton";

export function DashboardContent() {
  const navigate = useNavigate();
  
  const { data: stats, isLoading } = useQuery({
    queryKey: ["admin-dashboard-summary"],
    queryFn: async () => {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      
      const [orders, inventory, customers] = await Promise.all([
        supabase.from("orders").select("id, status, created_at").gte("created_at", today),
        supabase.from("products").select("id, stock").lt("stock", 10).eq("is_active", true),
        supabase.from("profiles").select("id", { count: 'exact', head: true })
      ]);

      return {
        todayOrders: orders.data?.length ?? 0,
        lowStock: inventory.data?.length ?? 0,
        totalCustomers: customers.count ?? 0,
        pendingOrders: orders.data?.filter(o => o.status === 'pending').length ?? 0
      };
    }
  });

  return (
    <div className="p-4 lg:p-8 space-y-6 lg:space-y-8 max-w-[1600px] mx-auto overflow-x-hidden">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 md:gap-6">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-normal tracking-tight">
            Admin Dashboard
          </h1>
          <div className="mt-4 flex flex-wrap gap-3">
            {!stats ? (
              <Skeleton className="h-8 w-40 rounded-full" />
            ) : (
              <>
                <div className="flex items-center gap-2 rounded-full border border-border bg-card/50 px-3 py-1.5 text-xs font-semibold shadow-sm">
                  <ShoppingCart className="size-3.5 text-primary" />
                  {stats.todayOrders} orders today
                </div>
                {stats.lowStock > 0 && (
                  <div className="flex items-center gap-2 rounded-full border border-border bg-card/50 px-3 py-1.5 text-xs font-semibold shadow-sm text-rose-600">
                    <TriangleAlert className="size-3.5" />
                    {stats.lowStock} products low on stock
                  </div>
                )}
              </>
            )}
            <SyncHealthWidget />
          </div>
        </div>

        <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&>*]:shrink-0 [&::-webkit-scrollbar]:hidden">
          <button
            onClick={() => {
              const el = document.querySelector('[data-search-trigger="true"]') as HTMLButtonElement;
              el?.click();
            }}
            className="flex items-center gap-3 rounded-full bg-card border border-border px-4 py-2 text-sm text-muted-foreground shadow-sm hover:bg-muted/50 transition-colors"
          >
            <Search className="size-4" />
            Quick search...
            <kbd className="hidden sm:inline rounded bg-muted px-1.5 py-0.5 text-[10px] font-mono">⌘K</kbd>
          </button>
          
          <Button 
            onClick={() => {
              // Trigger the search modal but we'll improve this to open a "New Order" flow if it existed.
              // For now, it takes them to the orders list as requested.
              navigate({ to: "/admin/orders" } as any);
            }} 
            className="rounded-full shadow-lg shadow-primary/20"
          >
            <Plus className="size-4" /> New Order
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="rounded-full">
                <SlidersHorizontal className="size-4" /> Views
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-2xl">
              <DropdownMenuLabel>Dashboard Views</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate({ to: "/admin/orders" } as any)}>Order Manager</DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate({ to: "/admin/products" } as any)}>Inventory</DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate({ to: "/admin/customers" } as any)}>Customers</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <StatsGrid />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-serif font-normal">Recent Performance</h3>
            <Button variant="ghost" size="sm" asChild className="text-primary font-bold rounded-full">
              <Link to="/admin/orders" search={{ q: "", page: 1, sortBy: "created_at", sortOrder: "desc", from: "", to: "", payment_status: "all", orderId: undefined }}>
                View all orders <ArrowRight className="size-3.5 ml-1" />
              </Link>
            </Button>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {!stats ? (
               Array.from({length: 2}).map((_, i) => <Skeleton key={i} className="h-32 rounded-3xl" />)
            ) : (
              <>
                <Card className="p-6 rounded-3xl border-border/50 bg-card hover:shadow-md transition-shadow">
                   <div className="flex items-center justify-between mb-4">
                     <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                       <TrendingUp className="size-5" />
                     </div>
                     <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-600">Trending Up</span>
                   </div>
                   <h4 className="text-sm font-semibold text-muted-foreground mb-1">Growth Forecast</h4>
                   <p className="text-2xl font-serif font-medium">+24.8%</p>
                   <p className="text-xs text-muted-foreground mt-2">Vs previous 30 days performance</p>
                </Card>
                
                <Card className="p-6 rounded-3xl border-border/50 bg-card hover:shadow-md transition-shadow">
                   <div className="flex items-center justify-between mb-4">
                     <div className="size-10 rounded-xl bg-amber-100 flex items-center justify-center text-amber-600">
                       <Package className="size-5" />
                     </div>
                     <span className="text-[10px] font-bold uppercase tracking-widest text-amber-600">Attention</span>
                   </div>
                   <h4 className="text-sm font-semibold text-muted-foreground mb-1">Stock Health</h4>
                   <p className="text-2xl font-serif font-medium">{stats.lowStock} Low</p>
                   <p className="text-xs text-muted-foreground mt-2">Active products near threshold</p>
                </Card>
              </>
            )}
          </div>

          <div className="space-y-4">
             <h3 className="text-xl font-serif font-normal mt-8">Latest Updates</h3>
             <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {policies.map((policy, i) => (
                  <PolicyCard key={i} policy={policy} />
                ))}
             </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-serif font-normal">Business Insights</h3>
            <div className="size-2 rounded-full bg-primary animate-pulse" />
          </div>
          <Card className="bg-primary/5 border-primary/20 p-6 rounded-3xl relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4">
              <div className="size-12 rounded-full bg-primary/10 grid place-items-center blur-2xl" />
            </div>
            <div className="space-y-6 relative z-10">
              <p className="text-sm font-medium leading-relaxed italic text-foreground/80">
                “Organic Tomatoes and Bell Peppers are trending this week. Consider restock as inventory levels are dropping faster than seasonal average.”
              </p>
              <p className="text-sm font-medium leading-relaxed italic text-foreground/80 border-t border-primary/10 pt-4">
                “New customer acquisition is up by 12%. Recommend launching a retention campaign for first-time buyers within the next 48 hours.”
              </p>
              <div className="flex items-center gap-2 pt-2">
                <Button variant="ghost" size="sm" className="h-8 rounded-full text-xs text-muted-foreground hover:bg-muted">
                  Dismiss ×
                </Button>
                <Button size="sm" className="h-8 rounded-full text-xs shadow-none">
                  Open full report <ArrowRight className="size-3 ml-1" />
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        <ActivityFeed loading={isLoading} />
        <RiskPanel loading={isLoading} />
        <UpcomingRenewals loading={isLoading} />
      </div>
    </div>
  );
}