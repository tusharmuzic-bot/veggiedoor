import { CheckCircle2, AlertTriangle, Loader2, X, Layers } from "lucide-react";
import { useMediaJobs, dismissJob } from "@/lib/media-jobs";

/**
 * Floating status panel for background media jobs. Mount once inside the
 * admin layout — reads from the module-level queue so any code path can
 * enqueue work without prop drilling.
 */
export function MediaJobsPanel() {
  const jobs = useMediaJobs();
  if (jobs.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[90] w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl">
      <div className="flex items-center gap-2 border-b border-border/60 bg-muted/40 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        <Layers className="size-3.5 text-primary" />
        Background media jobs · {jobs.length}
      </div>
      <ul className="max-h-72 divide-y divide-border/60 overflow-y-auto">
        {jobs.map((j) => (
          <li key={j.id} className="p-3 text-sm">
            <div className="flex items-start gap-2">
              <span className="mt-0.5 shrink-0">
                {j.status === "done" ? (
                  <CheckCircle2 className="size-4 text-primary" />
                ) : j.status === "error" ? (
                  <AlertTriangle className="size-4 text-destructive" />
                ) : (
                  <Loader2 className="size-4 animate-spin text-muted-foreground" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium" title={j.label}>{j.label}</p>
                {j.status === "error" ? (
                  <p className="mt-0.5 truncate text-xs text-destructive" title={j.error}>{j.error}</p>
                ) : (
                  <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full transition-all ${j.status === "done" ? "bg-primary" : "bg-primary/70"}`}
                      style={{ width: `${Math.round(j.progress * 100)}%` }}
                    />
                  </div>
                )}
              </div>
              {(j.status === "done" || j.status === "error") && (
                <button
                  onClick={() => dismissJob(j.id)}
                  className="shrink-0 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Dismiss"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}