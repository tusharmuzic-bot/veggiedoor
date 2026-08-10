import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Loader2,
  Activity,
  Search,
  Route as RouteIcon,
  User,
  GitCompare,
  RotateCcw,
  Download,
  Save,
  Star,
  Trash2,
  ArrowUpDown,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { DiffViewer, canRollback, type DiffRow } from "@/components/admin/DiffViewer";
import { useAdminRoles } from "@/hooks/use-admin-roles";
import { canPerform } from "@/lib/admin-permissions";
import { toast } from "sonner";
import { downloadCsv } from "@/lib/csv-validation";
import { logAdminAction } from "@/lib/admin-audit";

export const Route = createFileRoute("/admin/activity")({ component: AdminActivity });

type SortKey = "newest" | "oldest";
type Preset = {
  id: string;
  name: string;
  needle: string;
  action: string;
  from: string;
  to: string;
  sort: SortKey;
};
const PRESETS_KEY = "veggiedoor.admin.activity.presets.v1";

function loadPresets(): Preset[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(PRESETS_KEY) ?? "[]") as Preset[];
  } catch {
    return [];
  }
}
function savePresets(list: Preset[]): void {
  try {
    localStorage.setItem(PRESETS_KEY, JSON.stringify(list));
  } catch {
    /* quota */
  }
}

function AdminActivity() {
  const qc = useQueryClient();
  const { roles } = useAdminRoles();
  const allowRollback = canPerform(roles, "audit.rollback");
  const allowExport = canPerform(roles, "audit.export");
  const [needle, setNeedle] = useState("");
  const [action, setAction] = useState<string>("all");
  const [from, setFrom] = useState<string>(""); // YYYY-MM-DD
  const [to, setTo] = useState<string>("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [selected, setSelected] = useState<DiffRow | null>(null);
  const [presets, setPresets] = useState<Preset[]>(() => loadPresets());

  useEffect(() => {
    savePresets(presets);
  }, [presets]);

  const q = useQuery({
    queryKey: ["admin-activity"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("admin_activity_log" as never)
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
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
    const fromMs = from ? new Date(from + "T00:00:00").getTime() : null;
    const toMs = to ? new Date(to + "T23:59:59.999").getTime() : null;
    const rows = (q.data ?? []).filter((l) => {
      if (action !== "all" && l.action !== action) return false;
      const ts = new Date(l.created_at).getTime();
      if (fromMs !== null && ts < fromMs) return false;
      if (toMs !== null && ts > toMs) return false;
      if (!t) return true;
      const hay =
        `${l.action} ${l.entity ?? ""} ${l.entity_id ?? ""} ${l.actor_email ?? ""} ${(l as { route?: string }).route ?? ""} ${JSON.stringify(l.metadata ?? {})}`.toLowerCase();
      return hay.includes(t);
    });
    rows.sort((a, b) => {
      const av = new Date(a.created_at).getTime();
      const bv = new Date(b.created_at).getTime();
      return sort === "newest" ? bv - av : av - bv;
    });
    return rows;
  }, [q.data, needle, action, from, to, sort]);

  const applyPreset = (p: Preset) => {
    setNeedle(p.needle);
    setAction(p.action);
    setFrom(p.from);
    setTo(p.to);
    setSort(p.sort);
  };
  const savePreset = () => {
    const name = window.prompt("Preset name")?.trim();
    if (!name) return;
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `p-${Date.now()}`;
    setPresets((prev) => [...prev, { id, name, needle, action, from, to, sort }]);
    toast.success(`Preset "${name}" saved`);
  };
  const removePreset = (id: string) => setPresets((prev) => prev.filter((p) => p.id !== id));
  const resetFilters = () => {
    setNeedle("");
    setAction("all");
    setFrom("");
    setTo("");
    setSort("newest");
  };

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["admin-activity"] });
    qc.invalidateQueries({ queryKey: ["admin-products"] });
    qc.invalidateQueries({ queryKey: ["admin-categories"] });
    qc.invalidateQueries({ queryKey: ["public-catalog"] });
  };

  const exportCsv = () => {
    if (!allowExport) {
      toast.error("You don't have permission to export the audit log.");
      return;
    }
    if (!filtered.length) {
      toast.info("Nothing to export with current filters.");
      return;
    }
    const cols = [
      "created_at",
      "actor_email",
      "action",
      "entity",
      "entity_id",
      "route",
      "metadata",
    ] as const;
    const esc = (v: unknown): string => {
      if (v === null || v === undefined) return "";
      const s = typeof v === "object" ? JSON.stringify(v) : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = cols.join(",");
    const body = filtered
      .map((r) => cols.map((c) => esc((r as unknown as Record<string, unknown>)[c])).join(","))
      .join("\n");
    downloadCsv(
      `admin-activity-${new Date().toISOString().slice(0, 10)}.csv`,
      `${header}\n${body}\n`,
    );
    void logAdminAction("audit.export", "admin_activity_log", null, {
      count: filtered.length,
      filter: { action, q: needle },
    });
  };

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl">Access & Action Audit</h2>
          <p className="text-xs text-muted-foreground">
            Track exactly who changed access, when, and from which route.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={needle}
              onChange={(e) => setNeedle(e.target.value)}
              placeholder="Search actor, entity, route…"
              className="w-64 rounded-full border border-border bg-background pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <select
            value={action}
            onChange={(e) => setAction(e.target.value)}
            className="rounded-full border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="all">All actions</option>
            {actions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            title="From date"
            className="rounded-full border border-border bg-background px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            title="To date"
            className="rounded-full border border-border bg-background px-3 py-2 text-sm"
          />
          <button
            onClick={() => setSort((s) => (s === "newest" ? "oldest" : "newest"))}
            title="Toggle sort"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-2 text-sm font-semibold hover:bg-muted"
          >
            <ArrowUpDown className="size-4" /> {sort === "newest" ? "Newest" : "Oldest"}
          </button>
          <button
            onClick={savePreset}
            title="Save current filters as preset"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-2 text-sm font-semibold hover:bg-muted"
          >
            <Save className="size-4" /> Save preset
          </button>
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

      {presets.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-border/60 bg-muted/30 px-3 py-2 text-xs">
          <span className="font-semibold uppercase tracking-wider text-muted-foreground">
            Saved views
          </span>
          {presets.map((p) => (
            <span
              key={p.id}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-1"
            >
              <button
                onClick={() => applyPreset(p)}
                className="inline-flex items-center gap-1 font-semibold hover:text-primary"
              >
                <Star className="size-3" /> {p.name}
              </button>
              <button
                onClick={() => removePreset(p.id)}
                className="text-muted-foreground hover:text-destructive"
                aria-label={`Delete preset ${p.name}`}
              >
                <Trash2 className="size-3" />
              </button>
            </span>
          ))}
          <button
            onClick={resetFilters}
            className="ml-auto text-muted-foreground hover:text-foreground"
          >
            Reset filters
          </button>
        </div>
      )}

      {q.isLoading ? (
        <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground">
          <Activity className="mx-auto size-8 text-primary" />
          <p className="mt-2">No admin actions match your filter yet.</p>
        </div>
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
                    <span className="font-normal text-muted-foreground">
                      {l.entity ?? ""} {l.entity_id ?? ""}
                    </span>
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                    {l.actor_email && (
                      <span className="inline-flex items-center gap-1">
                        <User className="size-3" /> {l.actor_email}
                      </span>
                    )}
                    {route && (
                      <span className="inline-flex items-center gap-1">
                        <RouteIcon className="size-3" /> {route}
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <p className="whitespace-nowrap text-xs text-muted-foreground">
                    {new Date(l.created_at).toLocaleString()}
                  </p>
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
