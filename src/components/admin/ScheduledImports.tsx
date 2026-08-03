import { CalendarClock, Loader2, XCircle, X, CheckCircle2, AlertTriangle, Ban } from "lucide-react";
import {
  useScheduledImports,
  cancelScheduledImport,
  dismissScheduledImport,
} from "@/lib/import-scheduler";

/**
 * Compact panel listing pending / running / completed scheduled imports.
 * Renders nothing when the queue is empty so it doesn't clutter the page.
 */
export function ScheduledImports() {
  const items = useScheduledImports();
  if (items.length === 0) return null;
  return (
    <div className="mt-4 rounded-3xl border border-border/60 bg-card p-5">
      <h3 className="mb-3 inline-flex items-center gap-2 font-serif text-lg">
        <CalendarClock className="size-4 text-primary" /> Scheduled imports
      </h3>
      <ul className="divide-y divide-border/60">
        {items.map((s) => {
          const runAt = new Date(s.runAt).toLocaleString();
          const pct =
            s.progress && s.progress.total
              ? Math.round((s.progress.done / s.progress.total) * 100)
              : 0;
          return (
            <li key={s.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
              <span className="grid size-8 place-items-center rounded-full bg-muted">
                {s.status === "running" ? (
                  <Loader2 className="size-4 animate-spin text-primary" />
                ) : s.status === "done" ? (
                  <CheckCircle2 className="size-4 text-primary" />
                ) : s.status === "error" ? (
                  <AlertTriangle className="size-4 text-destructive" />
                ) : s.status === "cancelled" ? (
                  <Ban className="size-4 text-muted-foreground" />
                ) : (
                  <CalendarClock className="size-4 text-muted-foreground" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">
                  {s.mode} · {s.fileName ?? "unnamed.csv"} · {s.rows.length} rows
                </p>
                <p className="text-xs text-muted-foreground">
                  {s.status === "scheduled" && <>Runs at {runAt}</>}
                  {s.status === "running" && <>Committing… {pct}%</>}
                  {s.status === "done" && <>Completed · {s.message}</>}
                  {s.status === "error" && <span className="text-destructive">{s.message}</span>}
                  {s.status === "cancelled" && <>Cancelled before run</>}
                </p>
              </div>
              {(s.status === "scheduled" || s.status === "running") && (
                <button
                  onClick={() => cancelScheduledImport(s.id)}
                  className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                >
                  <XCircle className="size-3" /> Cancel
                </button>
              )}
              {(s.status === "done" || s.status === "error" || s.status === "cancelled") && (
                <button
                  onClick={() => dismissScheduledImport(s.id)}
                  className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Dismiss"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
