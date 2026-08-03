import { useSyncExternalStore } from "react";
import { notify } from "@/lib/admin-notifications";

/**
 * Tiny in-memory job queue for long-running media work (variant rendering,
 * uploads, etc.) so the admin UI can dispatch and immediately move on. The
 * MediaJobsPanel subscribes and shows live progress.
 *
 * Jobs support cancellation (via AbortSignal handed to the runner) and
 * one-click retry — the original runner is retained on the job record so
 * failed or cancelled work can be re-attempted without the caller having
 * to reconstruct payloads.
 */
export type JobStatus = "queued" | "running" | "done" | "error" | "cancelled";

export type MediaJob = {
  id: string;
  label: string;
  status: JobStatus;
  progress: number; // 0..1
  error?: string;
  startedAt: number;
};

type Listener = (jobs: MediaJob[]) => void;

let jobs: MediaJob[] = [];
// Runners + AbortControllers live outside the observable record so they
// don't leak into React renders. Keyed by job id.
const runners = new Map<string, JobRunner>();
const controllers = new Map<string, AbortController>();
const listeners = new Set<Listener>();

function emit(): void {
  jobs = [...jobs]; // new identity so React re-renders
  listeners.forEach((l) => l(jobs));
}

function patch(id: string, next: Partial<MediaJob>): void {
  jobs = jobs.map((j) => (j.id === id ? { ...j, ...next } : j));
  listeners.forEach((l) => l(jobs));
}

function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function useMediaJobs(): MediaJob[] {
  return useSyncExternalStore(
    subscribe,
    () => jobs,
    () => jobs,
  );
}

export function dismissJob(id: string): void {
  jobs = jobs.filter((j) => j.id !== id);
  runners.delete(id);
  controllers.delete(id);
  emit();
}

export type JobRunner = (onProgress: (p: number) => void, signal: AbortSignal) => Promise<void>;

function runJob(id: string): void {
  const run = runners.get(id);
  if (!run) return;
  const controller = new AbortController();
  controllers.set(id, controller);
  patch(id, { status: "running", progress: 0, error: undefined });
  void (async () => {
    try {
      await run((p) => {
        if (controller.signal.aborted) return;
        patch(id, { progress: Math.max(0, Math.min(1, p)) });
      }, controller.signal);
      if (controller.signal.aborted) {
        patch(id, { status: "cancelled", error: "Cancelled" });
        notify({
          kind: "info",
          title: "Media job cancelled",
          detail: labelOf(id),
          source: "media-job",
        });
        return;
      }
      patch(id, { status: "done", progress: 1 });
      notify({
        kind: "success",
        title: "Media job complete",
        detail: labelOf(id),
        source: "media-job",
      });
      setTimeout(() => dismissJob(id), 4000);
    } catch (e) {
      if (controller.signal.aborted) {
        patch(id, { status: "cancelled", error: "Cancelled" });
        notify({
          kind: "info",
          title: "Media job cancelled",
          detail: labelOf(id),
          source: "media-job",
        });
      } else {
        const err = e instanceof Error ? e.message : "Job failed";
        patch(id, { status: "error", error: err });
        notify({
          kind: "error",
          title: "Media job failed",
          detail: `${labelOf(id)} — ${err}`,
          source: "media-job",
        });
      }
    }
  })();
}

function labelOf(id: string): string {
  return jobs.find((j) => j.id === id)?.label ?? "Background job";
}

/**
 * Queue a media job. Returns immediately; the panel reflects progress.
 * Successful jobs auto-dismiss after a short delay; errors persist until
 * the admin dismisses or retries them.
 */
export function enqueueMediaJob(label: string, run: JobRunner): string {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `job-${Date.now()}-${Math.random()}`;
  jobs = [...jobs, { id, label, status: "queued", progress: 0, startedAt: Date.now() }];
  runners.set(id, run);
  emit();
  runJob(id);
  return id;
}

/** Signal cancellation to a running job. Safe to call at any status. */
export function cancelJob(id: string): void {
  const c = controllers.get(id);
  if (c && !c.signal.aborted) c.abort();
  const j = jobs.find((x) => x.id === id);
  if (j && (j.status === "queued" || j.status === "running")) {
    patch(id, { status: "cancelled", error: "Cancelled" });
  }
}

/** Retry an errored or cancelled job. No-op for running/done jobs. */
export function retryJob(id: string): void {
  const j = jobs.find((x) => x.id === id);
  if (!j) return;
  if (j.status !== "error" && j.status !== "cancelled") return;
  if (!runners.has(id)) return;
  runJob(id);
}
