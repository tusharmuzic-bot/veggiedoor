import { CalendarDays, CircleDollarSign } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function PolicyCard({
  policy,
}: {
  policy: {
    initials: string;
    name: string;
    type: string;
    status: string;
    tone: string;
    price: string;
    detail: string;
  };
}) {
  const tones: Record<string, string> = {
    green: "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400",
    pink: "bg-pink-100 text-pink-600 dark:bg-pink-900/30 dark:text-pink-400",
    amber: "bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400",
    red: "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400",
  };
  return (
    <Card className="p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-xs font-bold text-primary">
          {policy.initials}
        </div>
        <Badge variant="outline" className={tones[policy.tone] || ""}>
          {policy.status}
        </Badge>
      </div>

      <div className="mt-4">
        <h4 className="font-semibold text-sm">{policy.name}</h4>
        <p className="text-xs text-muted-foreground">{policy.type}</p>
      </div>

      <div className="mt-6 flex items-center justify-between pt-4 border-t border-border/50">
        <div className="flex items-center gap-1.5 text-xs font-bold">
          <CircleDollarSign className="size-3.5 text-muted-foreground" />
          {policy.price}
        </div>
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          {policy.detail.toLowerCase().includes("due") ? (
            <CalendarDays className="size-3.5" />
          ) : null}
          {policy.detail}
        </div>
      </div>
    </Card>
  );
}
