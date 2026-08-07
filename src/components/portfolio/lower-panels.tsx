import { activities, renewals } from "./data";
import { Card } from "@/components/ui/card";

export function ActivityFeed() {
  return (
    <Card className="p-6">
      <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        Activity Feed
      </h3>
      <div className="space-y-4">
        {activities.map(([time, title, sub], i) => (
          <div key={i} className="flex gap-4">
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground pt-1 w-12 shrink-0">
              {time}
            </span>
            <div className="flex-1">
              <p className="text-sm font-semibold">{title}</p>
              <p className="text-xs text-muted-foreground">{sub}</p>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function UpcomingRenewals() {
  return (
    <Card className="p-6">
      <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        Upcoming Renewals
      </h3>
      <div className="space-y-4">
        {renewals.map(([initials, name, type, days, tone], i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="grid size-8 place-items-center rounded-lg bg-primary/10 text-[10px] font-bold text-primary">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="truncate text-sm font-semibold">{name}</p>
              <p className="truncate text-xs text-muted-foreground">{type}</p>
            </div>
            <div className={`text-xs font-bold ${tone === 'red' ? 'text-rose-500' : tone === 'amber' ? 'text-amber-500' : 'text-green-500'}`}>
              {days}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function RiskPanel() {
  const rows = [
    ["Property", 12, "rose"],
    ["Vehicle", 8, "blue"],
    ["Liability", 9, "amber"],
    ["Life & health", 3, "green"],
  ] as const;
  return (
    <Card className="p-6">
      <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        Portfolio Risk
      </h3>
      <div className="space-y-4">
        {rows.map(([label, bars, tone]) => (
          <div key={label} className="flex items-center gap-4">
            <span className="w-24 text-xs font-medium text-muted-foreground">{label}</span>
            <div className="flex flex-1 gap-1">
              {Array.from({ length: 15 }).map((_, i) => (
                <div
                  key={i}
                  className={`h-4 flex-1 rounded-sm ${
                    i < bars
                      ? tone === "rose"
                        ? "bg-rose-500"
                        : tone === "blue"
                          ? "bg-blue-500"
                          : tone === "amber"
                            ? "bg-amber-500"
                            : "bg-green-500"
                      : "bg-muted/50"
                  }`}
                />
              ))}
            </div>
            <span className="text-xs font-bold tabular-nums">72</span>
          </div>
        ))}
      </div>
    </Card>
  );
}
