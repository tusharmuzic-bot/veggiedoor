import { useSyncExternalStore } from "react";
import type { CsvMode } from "@/lib/csv-validation";
import { commitRows } from "@/lib/csv-commit";
import { notify } from "@/lib/admin-notifications";

/**
 * Lightweight, in-memory scheduler for CSV imports. Admins can queue a
 * commit for a future time; the tick runs in the module (survives page
 * navigation inside the SPA session) so navigating away from the Bulk
 * Import page doesn't block or cancel the pending run.
 *
 * Intentionally not persisted across page reloads — a hard refresh clears
 * the queue. Persisting parsed rows (potentially large) in localStorage
 * causes quota errors; a future backend-scheduled job would be the right
 * home for durable scheduling.
 */

export type ScheduledImport = {
  id: string;
  mode: CsvMode;
  rows: Record<string, string>[];
  fileName: string | null;
  runAt: number;
  status: "scheduled" | "running" | "done" | "error" | "cancelled";
  message?: string;
  progress?: { done: number; total: number };
};

let queue: ScheduledImport[] = [];
const listeners = new Set<() => void>();
const controllers = new Map<string, AbortController>();

function emit(): void {
  queue = [...queue];
  listeners.forEach((fn) => fn());
}
function patch(id: string, next: Partial<ScheduledImport>): void {
  queue = queue.map((s) => (s.id === id ? { ...s, ...next } : s));
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function useScheduledImports(): ScheduledImport[] {
  return useSyncExternalStore(
    subscribe,
    () => queue,
    () => queue,
  );
}

export function scheduleImport(input: {
  mode: CsvMode;
  rows: Record<string, string>[];
  fileName: string | null;
  runAt: number;
}): string {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `sched-${Date.now()}`;
  queue = [...queue, { ...input, id, status: "scheduled" }];
  emit();
  return id;
}

export function cancelScheduledImport(id: string): void {
  const c = controllers.get(id);
  if (c && !c.signal.aborted) c.abort();
  patch(id, { status: "cancelled", message: "Cancelled" });
}

export function dismissScheduledImport(id: string): void {
  queue = queue.filter((s) => s.id !== id);
  controllers.delete(id);
  emit();
}

async function runOne(item: ScheduledImport): Promise<void> {
  const controller = new AbortController();
  controllers.set(item.id, controller);
  patch(item.id, { status: "running", progress: { done: 0, total: item.rows.length } });
  try {
    const results = await commitRows(item.mode, item.rows, {
      fileName: item.fileName,
      signal: controller.signal,
      onRowDone: (done, total) => patch(item.id, { progress: { done, total } }),
    });
    if (controller.signal.aborted) {
      patch(item.id, { status: "cancelled", message: "Cancelled" });
      return;
    }
    const ok = results.filter((r) => r.status === "ok").length;
    const err = results.length - ok;
    patch(item.id, { status: "done", message: `${ok} ok · ${err} failed` });
    if (err === 0)
      notify({
        kind: "success",
        title: `Scheduled import (${item.mode}) committed`,
        detail: `${ok} rows`,
        source: "scheduled-import",
      });
    else
      notify({
        kind: "warning",
        title: `Scheduled import committed with ${err} failed row(s)`,
        detail: `${ok} ok · ${err} failed`,
        source: "scheduled-import",
      });
  } catch (e) {
    patch(item.id, { status: "error", message: e instanceof Error ? e.message : "Import failed" });
    notify({
      kind: "error",
      title: "Scheduled import failed",
      detail: e instanceof Error ? e.message : undefined,
      source: "scheduled-import",
    });
  }
}

// Module-level tick — starts once and keeps running for the SPA lifetime.
if (typeof window !== "undefined") {
  setInterval(() => {
    const now = Date.now();
    queue.forEach((s) => {
      if (s.status === "scheduled" && s.runAt <= now) {
        void runOne(s);
      }
    });
  }, 5000);
}
