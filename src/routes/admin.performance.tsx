import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Gauge, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { measurePublicQueries } from "@/lib/catalog.functions";
import { LivePerformance } from "@/components/admin/LivePerformance";

export const Route = createFileRoute("/admin/performance")({
  component: AdminPerformance,
  head: () => ({
    meta: [
      { title: "Site Performance · VeggieDoor Admin" },
      { name: "description", content: "Track homepage load time, image sizes and query times." },
      { property: "og:title", content: "Site Performance · VeggieDoor Admin" },
      { property: "og:description", content: "Track homepage load time, image sizes and query times." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

type Run = {
  at: string;
  homeFirstByteMs: number;
  homeTotalMs: number;
  homeKb: number;
  imagesKb: number;
  imagesCount: number;
  slowestQueryMs: number;
};
type ImageRow = { name: string; url: string; kb: number | null };
const HISTORY_KEY = "vd-perf-history";

async function timeHomepage() {
  const t0 = performance.now();
  const res = await fetch(`/?perf=${Date.now()}`, { cache: "no-store" });
  const first = performance.now() - t0;
  const body = await res.arrayBuffer();
  return { first: Math.round(first), total: Math.round(performance.now() - t0), kb: Math.round(body.byteLength / 1024) };
}

async function imageSize(url: string): Promise<number | null> {
  try {
    const r = await fetch(url, { method: "HEAD", cache: "no-store" });
    const len = Number(r.headers.get("content-length"));
    if (len) return Math.round(len / 1024);
    const b = await (await fetch(url, { cache: "no-store" })).blob();
    return Math.round(b.size / 1024);
  } catch {
    return null;
  }
}

function AdminPerformance() {
  const measure = useServerFn(measurePublicQueries);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [home, setHome] = useState<Awaited<ReturnType<typeof timeHomepage>> | null>(null);
  const [queries, setQueries] = useState<Awaited<ReturnType<typeof measurePublicQueries>> | null>(null);
  const [images, setImages] = useState<ImageRow[]>([]);
  const [history, setHistory] = useState<Run[]>([]);

  useEffect(() => {
    try {
      setHistory(JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]"));
    } catch {
      setHistory([]);
    }
  }, []);

  async function run() {
    setRunning(true);
    setError(null);
    try {
      const [h, q, prods] = await Promise.all([
        timeHomepage(),
        measure(),
        supabase.from("products").select("name,image_url").eq("is_active", true).limit(200),
      ]);
      const list = ((prods.data ?? []) as Array<{ name: string; image_url: string | null }>).filter((p) => p.image_url);
      const sized: ImageRow[] = [];
      for (let i = 0; i < list.length; i += 8) {
        const chunk = list.slice(i, i + 8);
        const kbs = await Promise.all(chunk.map((p) => imageSize(p.image_url!)));
        chunk.forEach((p, j) => sized.push({ name: p.name, url: p.image_url!, kb: kbs[j] }));
      }
      sized.sort((a, b) => (b.kb ?? 0) - (a.kb ?? 0));
      setHome(h);
      setQueries(q);
      setImages(sized);
      const entry: Run = {
        at: new Date().toISOString(),
        homeFirstByteMs: h.first,
        homeTotalMs: h.total,
        homeKb: h.kb,
        imagesKb: sized.reduce((s, r) => s + (r.kb ?? 0), 0),
        imagesCount: sized.length,
        slowestQueryMs: Math.max(0, ...q.timings.map((t) => t.ms)),
      };
      const next = [entry, ...history].slice(0, 30);
      setHistory(next);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false);
    }
  }

  const tone = (ms: number, good: number, ok: number) =>
    ms <= good ? "text-primary" : ms <= ok ? "text-accent-foreground" : "text-destructive";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-serif text-2xl"><Gauge className="h-6 w-6" /> Site Performance</h1>
          <p className="text-sm text-muted-foreground">Measure the homepage, product photos and store queries. Results are saved on this device so you can compare over time.</p>
        </div>
        <Button onClick={run} disabled={running}>
          {running && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Run check
        </Button>
      </div>
      <LivePerformance />
      {error && <p className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

      {home && queries && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Homepage first reply" value={`${home.first} ms`} cls={tone(home.first, 600, 1200)} />
          <Stat label="Homepage fully received" value={`${home.total} ms`} cls={tone(home.total, 900, 1800)} />
          <Stat label="Homepage page size" value={`${home.kb} KB`} />
          <Stat label="Product photos total" value={`${images.reduce((s, r) => s + (r.kb ?? 0), 0)} KB · ${images.length}`} />
        </div>
      )}

      {queries && (
        <section className="rounded-lg border bg-card p-4">
          <h2 className="mb-2 font-semibold">Store queries (fresh, uncached)</h2>
          <div className="mb-3 flex flex-wrap gap-4 text-sm text-muted-foreground">
            {Object.entries(queries.cache).map(([k, v]) => (
              <span key={k}>{k === "catalog" ? "Products cache" : "Homepage cache"}: {v.hits} reused · {v.misses} refreshed{v.lastLoadMs != null ? ` · last refresh ${v.lastLoadMs} ms` : ""}</span>
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-muted-foreground"><th className="py-1">Data</th><th>Rows</th><th>Time</th></tr></thead>
              <tbody>
                {queries.timings.map((t) => (
                  <tr key={t.table} className="border-t">
                    <td className="py-1">{t.table.replace(/_/g, " ")}</td>
                    <td>{t.rows}</td>
                    <td className={tone(t.ms, 150, 400)}>{t.error ? "error" : `${t.ms} ms`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {images.length > 0 && (
        <section className="rounded-lg border bg-card p-4">
          <h2 className="mb-2 font-semibold">Product photos, largest first</h2>
          <ul className="max-h-80 divide-y overflow-y-auto text-sm">
            {images.map((r) => (
              <li key={r.url} className="flex justify-between gap-3 py-1">
                <span className="truncate">{r.name}</span>
                <span className={r.kb == null ? "text-muted-foreground" : r.kb > 150 ? "text-destructive" : r.kb > 60 ? "text-accent-foreground" : "text-primary"}>
                  {r.kb == null ? "unknown" : `${r.kb} KB`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-lg border bg-card p-4">
        <h2 className="mb-2 font-semibold">History</h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">No checks yet. Press "Run check".</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-muted-foreground"><th className="py-1">When</th><th>First reply</th><th>Full page</th><th>Page KB</th><th>Photos KB</th><th>Slowest query</th></tr></thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.at} className="border-t">
                    <td className="py-1 whitespace-nowrap">{new Date(h.at).toLocaleString("en-IN")}</td>
                    <td>{h.homeFirstByteMs} ms</td>
                    <td>{h.homeTotalMs} ms</td>
                    <td>{h.homeKb}</td>
                    <td>{h.imagesKb}</td>
                    <td>{h.slowestQueryMs} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value, cls }: { label: string; value: string; cls?: string }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 text-xl font-semibold ${cls ?? ""}`}>{value}</p>
    </div>
  );
}
