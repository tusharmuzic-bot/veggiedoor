import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Bug, Check, ChevronDown, ChevronRight, EyeOff, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { AsyncSection, EmptyState, LoadingRows } from "@/components/veggie/AsyncState";

export const Route = createFileRoute("/admin/errors")({
  component: AdminErrors,
});

type ErrorRow = {
  id: string;
  created_at: string;
  source: string;
  mechanism: string | null;
  message: string;
  stack: string | null;
  route: string | null;
  release: string | null;
  user_agent: string | null;
  user_id: string | null;
  fingerprint: string;
  status: string;
};

type Group = {
  fingerprint: string;
  latest: ErrorRow;
  count: number;
  users: number;
  firstSeen: string;
};

const STATUSES = ["open", "triaged", "resolved", "ignored"] as const;

function AdminErrors() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("open");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [expanded, setExpanded] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["admin-error-events", statusFilter, sourceFilter],
    queryFn: async () => {
      let query = supabase
        .from("error_events")
        .select("id, created_at, source, mechanism, message, stack, route, release, user_agent, user_id, fingerprint, status")
        .order("created_at", { ascending: false })
        .limit(500);
      if (statusFilter !== "all") query = query.eq("status", statusFilter);
      if (sourceFilter !== "all") query = query.eq("source", sourceFilter);
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return (data ?? []) as ErrorRow[];
    },
    staleTime: 15_000,
  });

  const groups = useMemo<Group[]>(() => {
    const map = new Map<string, { rows: ErrorRow[]; users: Set<string> }>();
    for (const row of q.data ?? []) {
      const g = map.get(row.fingerprint) ?? { rows: [], users: new Set<string>() };
      g.rows.push(row);
      if (row.user_id) g.users.add(row.user_id);
      map.set(row.fingerprint, g);
    }
    return Array.from(map.entries())
      .map(([fingerprint, g]) => ({
        fingerprint,
        latest: g.rows[0],
        count: g.rows.length,
        users: g.users.size,
        firstSeen: g.rows[g.rows.length - 1].created_at,
      }))
      .sort((a, b) => new Date(b.latest.created_at).getTime() - new Date(a.latest.created_at).getTime());
  }, [q.data]);

  async function setStatus(fingerprint: string, status: string) {
    const { error } = await supabase
      .from("error_events")
      .update({
        status,
        resolved_at: status === "resolved" ? new Date().toISOString() : null,
      })
      .eq("fingerprint", fingerprint);
    if (error) return toast.error("Could not update", { description: error.message });
    toast.success(`Marked ${status}`);
    void qc.invalidateQueries({ queryKey: ["admin-error-events"] });
  }

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl">Error tracking</h2>
          <p className="text-xs text-muted-foreground">
            Runtime failures reported from browsers and the server, grouped by fingerprint. Stacks map to
            source via the build's source maps.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select value={statusFilter} onChange={setStatusFilter} options={["open", "triaged", "resolved", "ignored", "all"]} label="Status" />
          <Select value={sourceFilter} onChange={setSourceFilter} options={["all", "client", "server"]} label="Source" />
        </div>
      </div>

      <AsyncSection
        loading={q.isLoading}
        error={q.isError ? (q.error as Error).message : null}
        onRetry={() => void q.refetch()}
        isEmpty={groups.length === 0}
        loadingFallback={<LoadingRows rows={5} />}
        emptyState={
          <EmptyState
            icon={ShieldCheck}
            title="No errors reported"
            description={
              statusFilter === "open"
                ? "Nothing is currently open. Switch the status filter to review resolved or ignored issues."
                : "No events match this filter."
            }
          />
        }
      >
        <div className="space-y-3">
          {groups.map((g) => {
            const isOpen = expanded === g.fingerprint;
            return (
              <article key={g.fingerprint} className="overflow-hidden rounded-3xl border border-border/60 bg-card">
                <button
                  onClick={() => setExpanded(isOpen ? null : g.fingerprint)}
                  aria-expanded={isOpen}
                  className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-muted/40"
                >
                  {isOpen ? <ChevronDown className="mt-1 size-4 shrink-0" /> : <ChevronRight className="mt-1 size-4 shrink-0" />}
                  <Bug className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{g.latest.message}</p>
                    <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                      <span>{g.count} event{g.count === 1 ? "" : "s"}</span>
                      <span>{g.users} user{g.users === 1 ? "" : "s"}</span>
                      <span>{g.latest.source}</span>
                      {g.latest.route && <code className="rounded bg-muted px-1">{g.latest.route}</code>}
                      <span>last {new Date(g.latest.created_at).toLocaleString("en-IN")}</span>
                      <span className="uppercase tracking-wide">{g.latest.status}</span>
                    </p>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-border/60 px-4 py-3">
                    <dl className="grid gap-2 text-xs sm:grid-cols-2">
                      <Detail label="Fingerprint" value={g.fingerprint} />
                      <Detail label="Mechanism" value={g.latest.mechanism ?? "—"} />
                      <Detail label="Release" value={g.latest.release ?? "—"} />
                      <Detail label="First seen" value={new Date(g.firstSeen).toLocaleString("en-IN")} />
                      <Detail label="User agent" value={g.latest.user_agent ?? "—"} />
                      <Detail label="User" value={g.latest.user_id ?? "signed out"} />
                    </dl>
                    {g.latest.stack && (
                      <pre className="mt-3 max-h-72 overflow-auto rounded-2xl bg-muted/50 p-3 text-[11px] leading-relaxed">
                        {g.latest.stack}
                      </pre>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {STATUSES.filter((s) => s !== g.latest.status).map((s) => (
                        <button
                          key={s}
                          onClick={() => void setStatus(g.fingerprint, s)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                        >
                          {s === "ignored" ? <EyeOff className="size-3.5" /> : <Check className="size-3.5" />}
                          Mark {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </AsyncSection>
    </section>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="truncate font-medium">{value}</dd>
    </div>
  );
}

function Select({
  value,
  onChange,
  options,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  label: string;
}) {
  return (
    <label className="flex items-center gap-2 text-xs text-muted-foreground">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}