import {
  AlarmClock,
  ArrowRight,
  Download,
  Plus,
  SlidersHorizontal,
  TriangleAlert,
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

export function DashboardContent() {
  return (
    <div className="p-4 lg:p-8 space-y-8 max-w-[1600px] mx-auto">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-4xl font-serif font-normal tracking-tight">
            Good Morning, Vansh
          </h1>
          <div className="mt-4 flex flex-wrap gap-3">
            <div className="flex items-center gap-2 rounded-full border border-border bg-card/50 px-3 py-1.5 text-xs font-semibold shadow-sm">
              <AlarmClock className="size-3.5 text-rose-500" />
              3 renewals due this week
            </div>
            <div className="flex items-center gap-2 rounded-full border border-border bg-card/50 px-3 py-1.5 text-xs font-semibold shadow-sm">
              <TriangleAlert className="size-3.5 text-amber-500" />
              2 claims require your review
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button className="rounded-full shadow-lg shadow-primary/20">
            <Plus className="size-4" /> New Policy
          </Button>
          <Button variant="outline" className="rounded-full">
            <Download className="size-4" /> Export
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="rounded-full">
                <SlidersHorizontal className="size-4" /> Filter
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-2xl">
              <DropdownMenuLabel>Filter Policies</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem>Active Policies</DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem>Pending Renewal</DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem>High Risk</DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem>Open Claims</DropdownMenuCheckboxItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-primary font-semibold">
                Clear Filters
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <StatsGrid />

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-8">
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-serif font-normal">Policy Portfolio</h3>
            <Button variant="ghost" size="sm" className="text-primary font-bold rounded-full">
              View all 1,235 <ArrowRight className="size-3.5 ml-1" />
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {policies.map((policy, i) => (
              <PolicyCard key={i} policy={policy} />
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-serif font-normal">AI Insights</h3>
            <div className="size-2 rounded-full bg-primary animate-pulse" />
          </div>
          <Card className="bg-primary/5 border-primary/20 p-6 rounded-3xl relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4">
              <div className="size-12 rounded-full bg-primary/10 grid place-items-center blur-2xl" />
            </div>
            <div className="space-y-6 relative z-10">
              <p className="text-sm font-medium leading-relaxed italic text-foreground/80">
                “Henderson Corp renewal due in 4 days. Del Sol property risk score
                elevated, 3 open claims correlate with weather events. 2 policies
                lapsing this month if no action taken.”
              </p>
              <p className="text-sm font-medium leading-relaxed italic text-foreground/80 border-t border-primary/10 pt-4">
                “Pinnacle Group upcoming audit in 10 days. Coastal region risk
                factors increasing, 4 claims associated with flooding incidents. 3
                policies need renewal confirmation this quarter.”
              </p>
              <div className="flex items-center gap-2 pt-2">
                <Button variant="ghost" size="sm" className="h-8 rounded-full text-xs text-muted-foreground hover:bg-muted">
                  Dismiss ×
                </Button>
                <Button size="sm" className="h-8 rounded-full text-xs shadow-none">
                  Open report <ArrowRight className="size-3 ml-1" />
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        <ActivityFeed />
        <RiskPanel />
        <UpcomingRenewals />
      </div>
    </div>
  );
}
