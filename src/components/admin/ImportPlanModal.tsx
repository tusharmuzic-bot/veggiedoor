import {
  CheckCircle2,
  Loader2,
  PackagePlus,
  PackageMinus,
  PackageCheck,
  X,
  ArrowRight,
} from "lucide-react";
import { fmtDiff, type Plan } from "@/lib/csv-plan";

/**
 * Read-only preview of an import run's exact intent, computed against the
 * current database state. The admin either dismisses or presses Commit,
 * which triggers the real upsert loop.
 */
export function ImportPlanModal({
  open,
  loading,
  plan,
  committing,
  onCancel,
  onCommit,
}: {
  open: boolean;
  loading: boolean;
  plan: Plan | null;
  committing: boolean;
  onCancel: () => void;
  onCommit: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[130] grid place-items-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex w-full max-w-4xl max-h-[92vh] flex-col overflow-hidden rounded-3xl border border-border/60 bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border/60 px-6 py-4">
          <div>
            <h3 className="font-serif text-2xl">Dry run · review changes</h3>
            <p className="text-xs text-muted-foreground">
              Nothing is written to the database until you confirm.
            </p>
          </div>
          <button
            onClick={onCancel}
            className="grid size-9 place-items-center rounded-full hover:bg-muted"
          >
            <X className="size-4" />
          </button>
        </div>

        {loading || !plan ? (
          <div className="grid flex-1 place-items-center p-16">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-4 gap-3 border-b border-border/60 bg-muted/30 px-6 py-4 text-sm">
              <Stat
                icon={<PackageCheck className="size-4" />}
                label="Total"
                value={plan.total}
                tone="neutral"
              />
              <Stat
                icon={<PackagePlus className="size-4" />}
                label="Insert"
                value={plan.inserts}
                tone="primary"
              />
              <Stat
                icon={<ArrowRight className="size-4" />}
                label="Update"
                value={plan.updates}
                tone="amber"
              />
              <Stat
                icon={<PackageMinus className="size-4" />}
                label="Unchanged"
                value={plan.unchanged}
                tone="muted"
              />
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {plan.rows.length === 0 ? (
                <p className="text-sm text-muted-foreground">No rows in this file.</p>
              ) : (
                <ul className="space-y-3">
                  {plan.rows.map((r) => (
                    <li
                      key={r.index}
                      className={`rounded-2xl border p-3 text-sm ${r.op === "insert" ? "border-primary/30 bg-primary/5" : r.op === "update" ? "border-amber-500/40 bg-amber-500/5" : "border-border/60 bg-muted/20"}`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${r.op === "insert" ? "bg-primary text-primary-foreground" : r.op === "update" ? "bg-amber-500 text-black" : "bg-muted text-muted-foreground"}`}
                        >
                          {r.op}
                        </span>
                        <span className="font-semibold">{r.name || "(unnamed)"}</span>
                        <span className="font-mono text-xs text-muted-foreground">{r.slug}</span>
                        <span className="ml-auto text-[11px] text-muted-foreground">
                          Row {r.index + 2}
                        </span>
                      </div>
                      {r.changes.length > 0 && (
                        <ul className="mt-2 space-y-1 rounded-xl bg-background/60 p-2 text-xs">
                          {r.changes.map((c) => (
                            <li key={c.field} className="grid grid-cols-[10rem,1fr] gap-2">
                              <span className="font-mono text-muted-foreground">{c.field}</span>
                              <span className="min-w-0">
                                <span className="rounded bg-destructive/10 px-1 text-destructive line-through">
                                  {truncate(fmtDiff(c.from))}
                                </span>
                                <ArrowRight className="mx-1 inline size-3 text-muted-foreground" />
                                <span className="rounded bg-primary/10 px-1 text-primary">
                                  {truncate(fmtDiff(c.to))}
                                </span>
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-border/60 bg-muted/30 px-6 py-3">
              <p className="text-xs text-muted-foreground">
                Committing will run {plan.inserts + plan.updates} write
                {plan.inserts + plan.updates === 1 ? "" : "s"} · {plan.unchanged} row
                {plan.unchanged === 1 ? "" : "s"} will be skipped.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={onCancel}
                  className="rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  onClick={onCommit}
                  disabled={committing || plan.inserts + plan.updates === 0}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
                >
                  {committing ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="size-4" />
                  )}{" "}
                  Commit changes
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function truncate(s: string): string {
  return s.length > 80 ? `${s.slice(0, 80)}…` : s;
}

function Stat({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  tone: "neutral" | "primary" | "amber" | "muted";
}) {
  const cls =
    tone === "primary"
      ? "bg-primary/10 text-primary"
      : tone === "amber"
        ? "bg-amber-500/15 text-amber-800"
        : tone === "muted"
          ? "bg-muted text-muted-foreground"
          : "bg-foreground/5 text-foreground";
  return (
    <div className={`flex items-center gap-2 rounded-2xl px-3 py-2 ${cls}`}>
      {icon}
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-wider">{label}</p>
        <p className="text-lg font-semibold tabular-nums">{value}</p>
      </div>
    </div>
  );
}
