import { useEffect, useMemo, useState } from "react";
import { Radio } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Sample = {
  id: number;
  created_at: string;
  kind: string;
  path: string;
  device: string | null;
  ttfb_ms: number | null;
  lcp_ms: number | null;
  cls: number | null;
  page_kb: number | null;
  image_kb: number | null;
  duration_ms: number | null;
};

const median = (a: number[]) => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
};

export function LivePerformance() {
  const [rows, setRows] = useState<Sample[]>([]);

  useEffect(() => {
    const since = new Date(Date.now() - 24 * 3600_000).toISOString();
    void supabase
      .from("perf_samples")
      .select("*")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(500)
      .then(({ data }) => setRows((data as Sample[]) ?? []));
    const ch = supabase
      .channel("perf-live")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "perf_samples" }, (p) =>
        setRows((r) => [p.new as Sample, ...r].slice(0, 500)),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, []);

  const s = useMemo(() => {
    const visits = rows.filter((r) => r.kind === "visit");
    const home = visits.filter((r) => r.path === "/");
    const pick = (a: Sample[], k: keyof Sample) => a.map((r) => r[k]).filter((v): v is number => v != null).map(Number);
    return {
      visits: visits.length,
      homeTtfb: median(pick(home, "ttfb_ms")),
      homeLcpMobile: median(pick(home.filter((r) => r.device === "mobile"), "lcp_ms")),
      homeLcpDesktop: median(pick(home.filter((r) => r.device === "desktop"), "lcp_ms")),
      imageKb: median(pick(visits, "image_kb")),
      queries: rows.filter((r) => r.kind === "query"),
      recent: visits.slice(0, 15),
    };
  }, [rows]);

  const ms = (v: number | null) => (v == null ? "—" : `${(v / 1000).toFixed(2)} s`);

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-4">
      <h2 className="flex items-center gap-2 font-serif text-xl">
        <Radio className="h-5 w-5 text-primary" /> Live from real shoppers (last 24 h)
      </h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Box label="Visits sampled" value={String(s.visits)} />
        <Box label="Homepage first byte" value={ms(s.homeTtfb)} />
        <Box label="Homepage LCP · phone" value={ms(s.homeLcpMobile)} />
        <Box label="Homepage LCP · desktop" value={ms(s.homeLcpDesktop)} />
        <Box label="Images per visit" value={s.imageKb == null ? "—" : `${Math.round(s.imageKb)} KB`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <h3 className="mb-2 text-sm font-medium">Latest visits</h3>
          <ul className="divide-y divide-border text-sm">
            {s.recent.length === 0 && <li className="py-2 text-muted-foreground">Waiting for visits…</li>}
            {s.recent.map((r) => (
              <li key={r.id} className="flex justify-between gap-2 py-1.5">
                <span className="truncate">{r.path} · {r.device}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {ms(r.ttfb_ms)} / {ms(r.lcp_ms)} · {r.image_kb ?? 0} KB
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="min-w-0">
          <h3 className="mb-2 text-sm font-medium">Fresh database loads (after edits)</h3>
          <ul className="divide-y divide-border text-sm">
            {s.queries.length === 0 && <li className="py-2 text-muted-foreground">None yet — shop data is being served from cache.</li>}
            {s.queries.slice(0, 15).map((r) => (
              <li key={r.id} className="flex justify-between gap-2 py-1.5">
                <span>{r.path === "catalog" ? "Products & categories" : "Homepage content"}</span>
                <span className="tabular-nums text-muted-foreground">
                  {r.duration_ms} ms · {new Date(r.created_at).toLocaleTimeString()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Box({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-background/60 p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-lg font-semibold tabular-nums">{value}</div>
    </div>
  );
}
