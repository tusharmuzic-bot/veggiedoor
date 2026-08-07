import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Package,
  ShoppingCart,
  TrendingUp,
  Users,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";

const trendStyles = {
  up: {
    text: "text-green-500",
    bar: "bg-green-400/30 last:bg-green-500",
    icon: ArrowUpRight,
  },
  down: {
    text: "text-red-500",
    bar: "bg-red-400/30 last:bg-red-500",
    icon: ArrowDownRight,
  },
  stable: {
    text: "text-blue-400",
    bar: "bg-blue-400/30 last:bg-blue-500",
    icon: ArrowRight,
  },
} as const;

export function StatsGrid() {
  const { data: stats } = useQuery({
    queryKey: ["admin-stats-cards"],
    queryFn: async () => {
       // Mock stats combined with some real counts
       const { count: productsCount } = await supabase.from("products").select("id", { count: 'exact', head: true });
       const { count: customersCount } = await supabase.from("profiles").select("id", { count: 'exact', head: true });
       const { count: ordersCount } = await supabase.from("orders").select("id", { count: 'exact', head: true });

       return [
         {
           icon: ShoppingCart,
           label: "Total Orders",
           value: ordersCount?.toString() ?? "0",
           delta: "12%",
           period: "this month",
           trend: "up" as const,
           bars: [8, 10, 9, 13, 12, 15, 18, 22, 28, 35],
         },
         {
           icon: TrendingUp,
           label: "Est. Revenue",
           value: "₹84.2K",
           delta: "8.4%",
           period: "vs last month",
           trend: "up" as const,
           bars: [9, 14, 18, 17, 14, 16, 22, 21, 28, 35],
         },
         {
           icon: Package,
           label: "Live Products",
           value: productsCount?.toString() ?? "0",
           delta: "2 new",
           period: "this week",
           trend: "stable" as const,
           bars: [30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
         },
         {
           icon: Users,
           label: "Customers",
           value: customersCount?.toString() ?? "0",
           delta: "5.2%",
           period: "growth",
           trend: "up" as const,
           bars: [14, 11, 9, 12, 10, 15, 28, 13, 20, 18],
         },
       ];
    }
  });

  if (!stats) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-40 rounded-3xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat, index) => {
        const styles = trendStyles[stat.trend];
        const TrendIcon = styles.icon;

        return (
          <Card key={index} className="p-6 overflow-hidden border-border/50 bg-card hover:shadow-md transition-shadow">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <stat.icon className="size-5" />
              </div>
              <h4 className="text-sm font-semibold text-muted-foreground">{stat.label}</h4>
            </div>

            <div className="mt-6 flex items-end justify-between">
              <div>
                <div className="text-3xl font-serif font-normal tracking-tight">
                  {stat.value}
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  <div className={`flex items-center gap-0.5 text-xs font-bold ${styles.text}`}>
                    <TrendIcon className="size-3" />
                    {stat.delta}
                  </div>
                  {stat.period && (
                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      {stat.period}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-end gap-1 h-12">
                {stat.bars.map((height, i) => (
                  <div
                    key={i}
                    className={`w-1 rounded-full ${styles.bar}`}
                    style={{ height: `${(height / 35) * 100}%` }}
                  />
                ))}
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}