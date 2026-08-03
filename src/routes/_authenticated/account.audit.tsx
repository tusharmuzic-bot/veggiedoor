import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Loader2, Search, X, ChevronLeft, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { AccountShell, GlassPanel, SectionHeading } from "@/components/veggie/AccountShell";

export const Route = createFileRoute("/_authenticated/account/audit")({
  component: AuditPage,
  head: () => ({
    meta: [
      { title: "Security audit log · VeggieDoor" },
      {
        name: "description",
        content: "Search and page through every security event on your VeggieDoor account.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
});

type SecEvent = {
  id: string;
  kind: string;
  created_at: string;
  user_agent: string | null;
  metadata: Record<string, unknown> | null;
};

const PAGE_SIZE = 25;

// Local-midnight parsing so the filter shows the user's calendar day, not
// UTC. Kept in sync with the CSV export on the Security page.
function localDayStart(d: string): number {
  const [y, m, day] = d.split("-").map(Number);
  if (!y || !m || !day) return NaN;
  return new Date(y, m - 1, day, 0, 0, 0, 0).getTime();
}
function localDayEndExclusive(d: string): number {
  const [y, m, day] = d.split("-").map(Number);
  if (!y || !m || !day) return NaN;
  return new Date(y, m - 1, day + 1, 0, 0, 0, 0).getTime();
}

function AuditPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState<SecEvent[] | null>(null);
  const [kindFilter, setKindFilter] = useState<string>("all");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [query, setQuery] = useState<string>("");
  const [page, setPage] = useState<number>(0);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    (async () => {
      const { data } = await supabase
        .from("security_events")
        .select("id, kind, created_at, user_agent, metadata")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1000);
      if (!alive) return;
      setEvents((data ?? []) as SecEvent[]);
    })();
    return () => {
      alive = false;
    };
  }, [user]);

  const kinds = useMemo(
    () => ["all", ...Array.from(new Set((events ?? []).map((e) => e.kind))).sort()],
    [events],
  );

  const filtered = useMemo(() => {
    if (!events) return [];
    const fromTs = fromDate ? localDayStart(fromDate) : -Infinity;
    const toTs = toDate ? localDayEndExclusive(toDate) : Infinity;
    const q = query.trim().toLowerCase();
    return events.filter((e) => {
      if (kindFilter !== "all" && e.kind !== kindFilter) return false;
      const t = new Date(e.created_at).getTime();
      if (t < fromTs || t >= toTs) return false;
      if (q) {
        const hay =
          `${e.kind} ${e.user_agent ?? ""} ${JSON.stringify(e.metadata ?? {})}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, kindFilter, fromDate, toDate, query]);

  // Reset to first page whenever the filter set changes.
  useEffect(() => {
    setPage(0);
  }, [kindFilter, fromDate, toDate, query]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages - 1);
  const rows = filtered.slice(currentPage * PAGE_SIZE, currentPage * PAGE_SIZE + PAGE_SIZE);

  return (
    <AccountShell
      title="Security audit log"
      description="Every security-relevant event on your account. Filters mirror the CSV export on the Security page."
    >
      <GlassPanel>
        <SectionHeading title="Filter" />
        <div className="grid gap-2 sm:grid-cols-4">
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Event type
            <select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value)}
              className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
            >
              {kinds.map((k) => (
                <option key={k} value={k}>
                  {k === "all" ? "All types" : k.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            From
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
            />
          </label>
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            To
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
            />
          </label>
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Search
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ip, ua, metadata…"
                aria-label="Search audit events"
                className="w-full rounded-md border border-border bg-background pl-8 pr-8 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
              />
              {query && (
                <button
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </label>
        </div>
        <p className="mt-3 text-xs text-muted-foreground" data-testid="audit-count">
          {events === null
            ? "Loading…"
            : `${filtered.length} of ${events.length} event${events.length === 1 ? "" : "s"}`}
        </p>
      </GlassPanel>

      <GlassPanel className="mt-4">
        <SectionHeading title="Events" />
        {events === null ? (
          <div className="grid place-items-center p-12">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No events match this filter.</p>
        ) : (
          <ul className="divide-y divide-border/60 text-sm" data-testid="audit-rows">
            {rows.map((e) => (
              <li key={e.id} className="py-3">
                <div className="flex flex-wrap items-baseline gap-2">
                  <p className="font-medium text-foreground capitalize">
                    {e.kind.replace(/_/g, " ")}
                  </p>
                  <span className="text-xs text-muted-foreground">
                    {new Date(e.created_at).toLocaleString()}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground truncate">
                  {e.user_agent ?? "unknown device"}
                </p>
                {e.metadata && Object.keys(e.metadata).length > 0 && (
                  <pre className="mt-1 max-h-32 overflow-auto rounded-md bg-muted/50 p-2 text-[11px] leading-snug text-muted-foreground">
                    {JSON.stringify(e.metadata, null, 2)}
                  </pre>
                )}
              </li>
            ))}
          </ul>
        )}
        {filtered.length > PAGE_SIZE && (
          <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Page {currentPage + 1} of {pages}
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={currentPage === 0}
                data-testid="audit-prev"
                className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1 font-semibold hover:bg-muted disabled:opacity-40"
              >
                <ChevronLeft className="size-3.5" /> Prev
              </button>
              <button
                onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}
                disabled={currentPage >= pages - 1}
                data-testid="audit-next"
                className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1 font-semibold hover:bg-muted disabled:opacity-40"
              >
                Next <ChevronRight className="size-3.5" />
              </button>
            </div>
          </div>
        )}
      </GlassPanel>
    </AccountShell>
  );
}
