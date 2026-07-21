import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Activity, Search, Route as RouteIcon, User, GitCompare, RotateCcw, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { DiffViewer, canRollback, type DiffRow } from "@/components/admin/DiffViewer";
import { useAdminRoles } from "@/hooks/use-admin-roles";
import { canPerform } from "@/lib/admin-permissions";
import { toast } from "sonner";
import { downloadCsv } from "@/lib/csv-validation";
import { logAdminAction } from "@/lib/admin-audit";

export const Route = createFileRoute("/_authenticated/admin/activity")({ component: AdminActivity });

function AdminActivity() {
  const qc = useQueryClient();
  const { roles } = useAdminRoles();
  const allowRollback = canPerform(roles, "audit.rollback");
  const allowExport = canPerform(roles, "audit.export");
  const [needle, setNeedle] = useState("");
  const [action, setAction] = useState<string>("all");
  const [selected, setSelected] = useState<DiffRow | null>(null);

  const q = useQuery({
    queryKey: ["admin-activity"],
    queryFn: async () => {
      const { data, error } = await supabase.from("admin_activity_log" as never).select("*").order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return data as unknown as DiffRow[];
    },
  });

  const actions = useMemo(() => {
    const s = new Set<string>();
    (q.data ?? []).forEach((l) => s.add(l.action));
    return Array.from(s).sort();
  }, [q.data]);

  const filtered = useMemo(() => {
    const t = needle.trim().toLowerCase();
    return (q.data ?? []).filter((l) => {
      if (action !== "all" && l.action !== action) return false;
      if (!t) return true;
      const hay = `${l.action} ${l.entity ?? ""} ${l.entity_id ?? ""} ${l.actor_email ?? ""} ${(l as { route?: string }).route ?? ""} ${JSON.stringify(l.metadata ?? {})}`.toLowerCase();
      return hay.includes(t);
    });
  }, [q.data, needle, action]);

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["admin-activity"] });
    qc.invalidateQueries({ queryKey: ["admin-products"] });
    qc.invalidateQueries({ queryKey: ["admin-categories"] });
    qc.invalidateQueries({ queryKey: ["public-catalog"] });
  };

  const exportCsv = () => {
    if (!allowExport) { toast.error("You don't have permission to export the audit log."); return; }
    if (!filtered.length) { toast.info("Nothing to export with current filters."); return; }
    const cols = ["created_at", "actor_email", "action", "entity", "entity_id", "route", "metadata"] as const;
    const esc = (v: unknown): string => {
      if (v === null || v === undefined) return "";
      const s = typeof v === "object" ? JSON.stringify(v) : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = cols.join(",");
    const body = filtered.map((r) => cols.map((c) => esc((r as unknown as Record<string, unknown>)[c])).join(",")).join("\n");
    downloadCsv(`admin-activity-${new Date().toISOString().slice(0, 10)}.csv`, `${header}\n${body}\n`);
    void logAdminAction("audit.export", "admin_activity_log", null, { count: filtered.length, filter: { action, q: needle } });
  };

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl">Activity Log</h2>
          <p className="text-xs text-muted-foreground">Who changed what, when, from which route — and revert specific edits.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input value={needle} onChange={(e) => setNeedle(e.target.value)} placeholder="Search actor, entity, route…" className="w-64 rounded-full border border-border bg-background pl-9 pr-3 py-2 text-sm" />
          </div>
          <select value={action} onChange={(e) => setAction(e.target.value)} className="rounded-full border border-border bg-background px-3 py-2 text-sm">
            <option value="all">All actions</option>
            {actions.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <button
            onClick={exportCsv}
            disabled={!allowExport}
            title={allowExport ? "Export filtered rows as CSV" : "Admins only"}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-40"
          >
            <Download className="size-4" /> Export CSV
          </button>
        </div>
      </div>
      {q.isLoading ? (
        <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground"><Activity className="mx-auto size-8 text-primary" /><p className="mt-2">No admin actions match your filter yet.</p></div>
      ) : (
        <ul className="divide-y divide-border/60 rounded-3xl border border-border/60 bg-card">
          {filtered.map((l) => {
            const rollbackable = canRollback(l);
            const route = (l as { route?: string }).route;
            const hasDiff = !!(l.metadata?.before || l.metadata?.after);
            return (
              <li key={l.id} className="flex items-start justify-between gap-4 p-4 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {l.action}{" "}
                    <span className="font-normal text-muted-foreground">{l.entity ?? ""} {l.entity_id ?? ""}</span>
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                    {l.actor_email && <span className="inline-flex items-center gap-1"><User className="size-3" /> {l.actor_email}</span>}
                    {route && <span className="inline-flex items-center gap-1"><RouteIcon className="size-3" /> {route}</span>}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <p className="whitespace-nowrap text-xs text-muted-foreground">{new Date(l.created_at).toLocaleString()}</p>
                  <div className="flex gap-1.5">
                    {hasDiff && (
                      <button
                        onClick={() => setSelected(l)}
                        className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold hover:bg-muted"
                      >
                        <GitCompare className="size-3" /> Diff
                      </button>
                    )}
                    {rollbackable && allowRollback && (
                      <button
                        onClick={() => setSelected(l)}
                        className="inline-flex items-center gap-1 rounded-full border border-destructive/40 bg-destructive/5 px-2.5 py-1 text-[11px] font-semibold text-destructive hover:bg-destructive/10"
                      >
                        <RotateCcw className="size-3" /> Roll back
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <DiffViewer
        open={!!selected}
        row={selected}
        onClose={() => setSelected(null)}
        onRolledBack={invalidateAll}
      />
    </section>
  );
}