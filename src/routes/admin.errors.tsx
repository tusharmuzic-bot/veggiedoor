import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useMemo, useState } from "react";
import {
  Bug,
  Check,
  ChevronDown,
  ChevronRight,
  EyeOff,
  PlayCircle,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { AsyncSection, EmptyState, LoadingRows } from "@/components/veggie/AsyncState";
import { ErrorAlertSettings } from "@/components/veggie/ErrorAlertSettings";
import { WebVitalsPanel } from "@/components/veggie/WebVitalsPanel";
import { cn } from "@/lib/utils";

// rrweb-player is DOM-only and heavy — keep it out of the admin bundle until a
// replay is actually opened.
const SessionReplayPlayer = lazy(() => import("@/components/veggie/SessionReplayPlayer"));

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
  severity: string | null;
  replay_id: string | null;
  alerted_at: string | null;
};

type Group = {
  fingerprint: string;
  latest: ErrorRow;
  count: number;
  users: number;
  firstSeen: string;
  severity: string;
  replayId: string | null;
};

const STATUSES = ["open", "triaged", "resolved", "ignored"] as const;
const SEVERITIES = ["critical", "error", "warning", "info"] as const;

const SEVERITY_STYLES: Record<string, string> = {
  critical: "bg-destructive/15 text-destructive border-destructive/30",
  error: "bg-orange-500/15 text-orange-600 border-orange-500/30",
  warning: "bg-amber-500/15 text-amber-600 border-amber-500/30",
  info: "bg-muted text-muted-foreground border-border",
};

function SeverityBadge({ severity }: { severity: string }) {
  return (
    <span
      className={cn(
        "rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
        SEVERITY_STYLES[severity] ?? SEVERITY_STYLES.info,
      )}
    >
      {severity}
    </span>
  );
}

function AdminErrors() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("open");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [replayOpen, setReplayOpen] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["admin-error-events", statusFilter, sourceFilter, severityFilter],
    queryFn: async () => {
      let query = supabase
        .from("error_events")
        .select(
          "id, created_at, source, mechanism, message, stack, route, release, user_agent, user_id, fingerprint, status, severity, replay_id, alerted_at",
        )
        .order("created_at", { ascending: false })
        .limit(500);
      if (statusFilter !== "all") query = query.eq("status", statusFilter);
      if (sourceFilter !== "all") query = query.eq("source", sourceFilter);
      if (severityFilter !== "all") query = query.eq("severity", severityFilter);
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
        // Surface the worst severity ever seen for the group, not just the
        // latest event's.
        severity:
          SEVERITIES.find((s) => g.rows.some((r) => r.severity === s)) ??
          g.rows[0].severity ??
          "error",
        replayId: g.rows.find((r) => r.replay_id)?.replay_id ?? null,
      }))
      .sort(
        (a, b) => new Date(b.latest.created_at).getTime() - new Date(a.latest.created_at).getTime(),
      );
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
            Runtime failures reported from browsers and the server, grouped by fingerprint. Stacks
            map to source via the build's source maps.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select
            value={statusFilter}
            onChange={setStatusFilter}
            options={["open", "triaged", "resolved", "ignored", "all"]}
            label="Status"
          />
          <Select
            value={sourceFilter}
            onChange={setSourceFilter}
            options={["all", "client", "server"]}
            label="Source"
          />
          <Select
            value={severityFilter}
            onChange={setSeverityFilter}
            options={["all", ...SEVERITIES]}
            label="Severity"
          />
        </div>
      </div>

      <div className="mb-4 grid gap-4">
        <WebVitalsPanel />
        <ErrorAlertSettings />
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
              <article
                key={g.fingerprint}
                className="overflow-hidden rounded-3xl border border-border/60 bg-card"
              >
                <button
                  onClick={() => setExpanded(isOpen ? null : g.fingerprint)}
                  aria-expanded={isOpen}
                  className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-muted/40"
                >
                  {isOpen ? (
                    <ChevronDown className="mt-1 size-4 shrink-0" />
                  ) : (
                    <ChevronRight className="mt-1 size-4 shrink-0" />
                  )}
                  <Bug className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-semibold">
                      <SeverityBadge severity={g.severity} />
                      <span className="truncate">{g.latest.message}</span>
                    </p>
                    <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                      <span>
                        {g.count} event{g.count === 1 ? "" : "s"}
                      </span>
                      <span>
                        {g.users} user{g.users === 1 ? "" : "s"}
                      </span>
                      <span>{g.latest.source}</span>
                      {g.latest.route && (
                        <code className="rounded bg-muted px-1">{g.latest.route}</code>
                      )}
                      <span>last {new Date(g.latest.created_at).toLocaleString("en-IN")}</span>
                      <span className="uppercase tracking-wide">{g.latest.status}</span>
                      {g.replayId && <span className="text-primary">replay available</span>}
                      {g.latest.alerted_at && <span>alerted</span>}
                    </p>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-border/60 px-4 py-3">
                    <dl className="grid gap-2 text-xs sm:grid-cols-2">
                      <Detail label="Fingerprint" value={g.fingerprint} />
                      <Detail label="Mechanism" value={g.latest.mechanism ?? "—"} />
                      <Detail label="Release" value={g.latest.release ?? "—"} />
                      <Detail
                        label="First seen"
                        value={new Date(g.firstSeen).toLocaleString("en-IN")}
                      />
                      <Detail label="User agent" value={g.latest.user_agent ?? "—"} />
                      <Detail label="User" value={g.latest.user_id ?? "signed out"} />
                    </dl>
                    {g.latest.stack && (
                      <pre className="mt-3 max-h-72 overflow-auto rounded-2xl bg-muted/50 p-3 text-[11px] leading-relaxed">
                        {g.latest.stack}
                      </pre>
                    )}

                    {g.replayId && (
                      <div className="mt-3">
                        <button
                          onClick={() =>
                            setReplayOpen(replayOpen === g.replayId ? null : g.replayId)
                          }
                          aria-expanded={replayOpen === g.replayId}
                          className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary"
                        >
                          <PlayCircle className="size-3.5" />
                          {replayOpen === g.replayId
                            ? "Hide session replay"
                            : "Watch session replay"}
                        </button>
                        {replayOpen === g.replayId && (
                          <div className="mt-3">
                            <Suspense
                              fallback={
                                <p className="text-xs text-muted-foreground">Loading player…</p>
                              }
                            >
                              <SessionReplayPlayer replayId={g.replayId} />
                            </Suspense>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap gap-2">
                      {STATUSES.filter((s) => s !== g.latest.status).map((s) => (
                        <button
                          key={s}
                          onClick={() => void setStatus(g.fingerprint, s)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                        >
                          {s === "ignored" ? (
                            <EyeOff className="size-3.5" />
                          ) : (
                            <Check className="size-3.5" />
                          )}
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
