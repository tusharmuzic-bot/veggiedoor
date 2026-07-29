// Web Vitals summary for triage: p75 per metric over the last 7 days, plus a
// day-over-day regression flag so a perf slide can be correlated with a spike
// in errors on the same route.
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity, TrendingDown, TrendingUp } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { AsyncSection, EmptyState, LoadingRows } from "@/components/veggie/AsyncState";
import { cn } from "@/lib/utils";

type Row = {
  metric: string;
  value: number;
  rating: string;
  route: string | null;
  created_at: string;
};

const METRICS = ["LCP", "INP", "CLS", "FCP", "TTFB"] as const;
const UNIT: Record<string, string> = { LCP: "ms", INP: "ms", FCP: "ms", TTFB: "ms", CLS: "" };
// Google's "good" thresholds — used to colour the p75 badge.
const GOOD: Record<string, number> = { LCP: 2500, INP: 200, CLS: 0.1, FCP: 1800, TTFB: 800 };

function p75(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.75))];
}

function fmt(metric: string, value: number) {
  return metric === "CLS" ? value.toFixed(3) : `${Math.round(value)}${UNIT[metric] ?? ""}`;
}

export function WebVitalsPanel() {
  const since = useMemo(() => new Date(Date.now() - 7 * 864e5).toISOString(), []);

  const q = useQuery({
    queryKey: ["admin-web-vitals", since],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("web_vitals")
        .select("metric, value, rating, route, created_at")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(5000);
      if (error) throw new Error(error.message);
      return (data ?? []) as Row[];
    },
    staleTime: 60_000,
  });

  const summary = useMemo(() => {
    const rows = q.data ?? [];
    const dayAgo = Date.now() - 864e5;
    return METRICS.map((metric) => {
      const all = rows.filter((r) => r.metric === metric);
      const recent = all
        .filter((r) => new Date(r.created_at).getTime() >= dayAgo)
        .map((r) => Number(r.value));
      const baseline = all
        .filter((r) => new Date(r.created_at).getTime() < dayAgo)
        .map((r) => Number(r.value));
      const current = p75(recent) ?? p75(all.map((r) => Number(r.value)));
      const before = p75(baseline);
      // >20% worse than the previous six days counts as a regression.
      const regression =
        current !== null && before !== null && before > 0 && current > before * 1.2;
      const worstRoutes = Object.entries(
        all.reduce<Record<string, number[]>>((acc, r) => {
          const key = r.route ?? "unknown";
          (acc[key] ??= []).push(Number(r.value));
          return acc;
        }, {}),
      )
        .map(([route, values]) => ({ route, value: p75(values) ?? 0, samples: values.length }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 3);
      return { metric, current, before, regression, samples: all.length, worstRoutes };
    });
  }, [q.data]);

  const noData = (q.data ?? []).length === 0;

  return (
    <section className="rounded-3xl border border-border/60 bg-card p-4">
      <header className="mb-3 flex items-center gap-2">
        <Activity className="size-4 text-primary" aria-hidden />
        <h3 className="text-sm font-semibold">Web Vitals — p75, last 7 days</h3>
      </header>

      <AsyncSection
        loading={q.isLoading}
        error={q.isError ? (q.error as Error).message : null}
        onRetry={() => void q.refetch()}
        isEmpty={noData}
        loadingFallback={<LoadingRows rows={2} />}
        emptyState={
          <EmptyState
            icon={Activity}
            title="No performance samples yet"
            description="Vitals are collected from real visits and flushed when a page is hidden. Come back after some traffic."
          />
        }
      >
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {summary.map((s) => {
            const good = s.current !== null && s.current <= GOOD[s.metric];
            return (
              <div key={s.metric} className="rounded-2xl border border-border/60 p-3">
                <p className="text-xs text-muted-foreground">{s.metric}</p>
                <p
                  className={cn(
                    "mt-1 text-lg font-semibold",
                    s.current === null
                      ? "text-muted-foreground"
                      : good
                        ? "text-primary"
                        : "text-destructive",
                  )}
                >
                  {s.current === null ? "—" : fmt(s.metric, s.current)}
                </p>
                <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                  {s.regression ? (
                    <>
                      <TrendingUp className="size-3 text-destructive" aria-hidden />
                      <span className="text-destructive">
                        regressed vs {s.before !== null ? fmt(s.metric, s.before) : "—"}
                      </span>
                    </>
                  ) : (
                    <>
                      <TrendingDown className="size-3" aria-hidden /> stable
                    </>
                  )}
                </p>
                <p className="mt-1 text-[10px] text-muted-foreground">{s.samples} samples</p>
                {s.worstRoutes.length > 0 && (
                  <ul className="mt-2 space-y-0.5 text-[10px] text-muted-foreground">
                    {s.worstRoutes.map((r) => (
                      <li key={r.route} className="truncate">
                        <code>{r.route}</code> · {fmt(s.metric, r.value)}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </AsyncSection>
    </section>
  );
}
