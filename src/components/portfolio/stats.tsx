import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  File,
  RefreshCcw,
  ShieldCheck,
  WalletCards,
} from "lucide-react";
import { Card } from "@/components/ui/card";

const stats = [
  {
    icon: ShieldCheck,
    label: "Active orders",
    value: "1,392",
    delta: "23",
    period: "this month",
    trend: "up",
    bars: [8, 10, 9, 13, 12, 15, 18, 22, 28, 35],
  },
  {
    icon: WalletCards,
    label: "Total Revenue",
    value: "₹94.2K",
    delta: "8.4%",
    period: "vs last month",
    trend: "up",
    bars: [9, 14, 18, 17, 14, 16, 22, 21, 28, 35],
  },
  {
    icon: File,
    label: "Open Claims",
    value: "17",
    delta: "4",
    period: "this week",
    trend: "down",
    bars: [14, 11, 9, 12, 10, 15, 28, 13, 20, 18],
  },
  {
    icon: RefreshCcw,
    label: "Retention Rate",
    value: "91%",
    delta: "Stable",
    period: "",
    trend: "stable",
    bars: [30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  },
] as const;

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
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat, index) => {
        const styles = trendStyles[stat.trend];
        const TrendIcon = styles.icon;

        return (
          <Card key={index} className="p-6 overflow-hidden">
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
