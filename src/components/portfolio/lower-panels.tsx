import { activities, renewals } from "./data";
import { Card } from "@/components/ui/card";
import { ShoppingBag, CheckCircle2, AlertCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export function ActivityFeed({ loading = false }: { loading?: boolean }) {
  if (loading) {
    return (
      <Card className="p-6 rounded-3xl border-border/50 bg-card">
        <Skeleton className="h-4 w-24 mb-6" />
        <div className="space-y-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex gap-4">
              <Skeleton className="size-2 rounded-full mt-1.5" />
              <div className="flex-1 space-y-2">
                <div className="flex justify-between">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-12" />
                </div>
                <Skeleton className="h-3 w-48" />
              </div>
            </div>
          ))}
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6 rounded-3xl border-border/50 bg-card">
      <h3 className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
        Live Activity
      </h3>
      <div className="space-y-6">
        {activities.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-xs text-muted-foreground">No recent activity found.</p>
          </div>
        ) : (
          activities.map(([time, title, sub], i) => (
            <div key={i} className="flex gap-4 group cursor-default">
              <div className="flex flex-col items-center">
                <div className="size-2 rounded-full bg-primary ring-4 ring-primary/10 group-hover:scale-110 transition-transform" />
                {i < activities.length - 1 && <div className="w-px h-full bg-border/50 my-1" />}
              </div>
              <div className="flex-1 pb-1">
                <div className="flex items-center justify-between mb-0.5">
                  <p className="text-sm font-semibold">{title}</p>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    {time}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{sub}</p>
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}

export function UpcomingRenewals({ loading = false }: { loading?: boolean }) {
  if (loading) {
    return (
      <Card className="p-6 rounded-3xl border-border/50 bg-card">
        <Skeleton className="h-4 w-32 mb-6" />
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 p-2">
              <Skeleton className="size-10 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-2 w-16" />
              </div>
              <Skeleton className="h-5 w-12 rounded-full" />
            </div>
          ))}
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6 rounded-3xl border-border/50 bg-card">
      <h3 className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
        Inventory Alerts
      </h3>
      <div className="space-y-4">
        {renewals.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-xs text-muted-foreground">No pending alerts.</p>
          </div>
        ) : (
          renewals.map(([initials, name, type, days, tone], i) => (
            <div key={i} className="flex items-center gap-3 p-2 rounded-2xl hover:bg-muted/30 transition-colors">
              <div className={`grid size-10 place-items-center rounded-xl font-bold text-xs ${
                tone === 'red' ? 'bg-rose-100 text-rose-600' : tone === 'amber' ? 'bg-amber-100 text-amber-600' : 'bg-primary/10 text-primary'
              }`}>
                {initials}
              </div>
              <div className="flex-1 min-w-0">
                <p className="truncate text-sm font-semibold">{name}</p>
                <p className="truncate text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{type}</p>
              </div>
              <div className={`text-xs font-bold px-2 py-1 rounded-full ${
                tone === 'red' ? 'bg-rose-50 text-rose-500' : tone === 'amber' ? 'bg-amber-50 text-amber-500' : 'bg-primary/5 text-primary'
              }`}>
                {days} left
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}

export function RiskPanel({ loading = false }: { loading?: boolean }) {
  const rows = [
    { label: "Veggies", count: 85, icon: ShoppingBag, tone: "green" },
    { label: "Fruits", count: 62, icon: CheckCircle2, tone: "blue" },
    { label: "Exotics", count: 24, icon: AlertCircle, tone: "amber" },
    { label: "Herbs", count: 42, icon: CheckCircle2, tone: "green" },
  ] as const;
  
  if (loading) {
    return (
      <Card className="p-6 rounded-3xl border-border/50 bg-card">
        <Skeleton className="h-4 w-36 mb-6" />
        <div className="space-y-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="flex justify-between">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-3 w-8" />
              </div>
              <Skeleton className="h-2 w-full rounded-full" />
            </div>
          ))}
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6 rounded-3xl border-border/50 bg-card">
      <h3 className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
        Stock Composition
      </h3>
      <div className="space-y-5">
        {rows.map(({ label, count, tone, icon: Icon }) => (
          <div key={label} className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <div className="flex items-center gap-2">
                <Icon className="size-3.5 text-muted-foreground" />
                <span>{label}</span>
              </div>
              <span className="tabular-nums">{count}%</span>
            </div>
            <div className="relative h-2 w-full rounded-full bg-muted/50 overflow-hidden">
              <div
                className={`absolute left-0 top-0 h-full rounded-full transition-all duration-500 ${
                  tone === "blue" ? "bg-sky-500" : tone === "amber" ? "bg-amber-500" : "bg-primary"
                }`}
                style={{ width: `${count}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}