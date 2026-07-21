import { useSyncExternalStore } from "react";

/**
 * Tiny in-memory job queue for long-running media work (variant rendering,
 * uploads, etc.) so the admin UI can dispatch and immediately move on. The
 * MediaJobsPanel subscribes and shows live progress.
 */
export type JobStatus = "queued" | "running" | "done" | "error";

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
  return () => { listeners.delete(fn); };
}

export function useMediaJobs(): MediaJob[] {
  return useSyncExternalStore(subscribe, () => jobs, () => jobs);
}

export function dismissJob(id: string): void {
  jobs = jobs.filter((j) => j.id !== id);
  emit();
}

export type JobRunner = (onProgress: (p: number) => void) => Promise<void>;

/**
 * Queue a media job. Returns immediately; the panel reflects progress.
 * Successful jobs auto-dismiss after a short delay; errors persist until
 * the admin dismisses them.
 */
export function enqueueMediaJob(label: string, run: JobRunner): string {
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `job-${Date.now()}-${Math.random()}`;
  jobs = [...jobs, { id, label, status: "queued", progress: 0, startedAt: Date.now() }];
  emit();
  void (async () => {
    patch(id, { status: "running" });
    try {
      await run((p) => patch(id, { progress: Math.max(0, Math.min(1, p)) }));
      patch(id, { status: "done", progress: 1 });
      setTimeout(() => dismissJob(id), 4000);
    } catch (e) {
      patch(id, { status: "error", error: e instanceof Error ? e.message : "Job failed" });
    }
  })();
  return id;
}