// Client-side propagation metrics: measures the time between an admin
// save and when the storefront actually sees the new value. Persists to
// `propagation_metrics` and emits warning audit rows when >10s.
import { supabase } from "@/integrations/supabase/client";
import { syncHealth } from "@/lib/sync-health";
import { logAdminAction } from "@/lib/admin-audit";

const THRESHOLD_MS = 10_000;
const PENDING_KEY = "veggiedoor:propagation:pending";

type Pending = {
  id: string;
  entity: string;
  entity_id: string;
  saved_at: number;
};

function readPending(): Pending[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(PENDING_KEY) ?? "[]");
  } catch {
    return [];
  }
}
function writePending(list: Pending[]) {
  try {
    window.localStorage.setItem(PENDING_KEY, JSON.stringify(list.slice(-50)));
  } catch {
    /* quota */
  }
}

/** Called by admin save handlers. Records a `saved_at` row and adds a
 * local pending marker keyed by entity+id so any tab (usually the
 * storefront) can ack it when it observes the change. */
export async function markSaved(entity: string, entity_id: string): Promise<string | null> {
  try {
    const { data: user } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from("propagation_metrics" as never)
      .insert({ entity, entity_id, actor_id: user.user?.id ?? null } as never)
      .select("id")
      .single();
    if (error || !data) return null;
    const id = (data as { id: string }).id;
    const pending = readPending();
    pending.push({ id, entity, entity_id, saved_at: Date.now() });
    writePending(pending);
    return id;
  } catch {
    return null;
  }
}

/** Called by storefront listeners when a matching change is observed
 * live. Updates the metric row with the elapsed time and, if >10s, logs
 * an audit warning. */
export async function ackPropagation(entity: string, entity_id: string): Promise<void> {
  const pending = readPending();
  const idx = pending.findIndex((p) => p.entity === entity && p.entity_id === entity_id);
  if (idx === -1) return;
  const p = pending[idx];
  const ms = Date.now() - p.saved_at;
  const breached = ms > THRESHOLD_MS;
  pending.splice(idx, 1);
  writePending(pending);
  try {
    await supabase
      .from("propagation_metrics" as never)
      .update({ acked_at: new Date().toISOString(), propagation_ms: ms, breached } as never)
      .eq("id", p.id);
    if (breached) {
      syncHealth.recordError(`Propagation exceeded 10s (${ms}ms)`, `${entity} ${entity_id}`);
      void logAdminAction("propagation.breach", entity, entity_id, {
        ms,
        threshold_ms: THRESHOLD_MS,
      });
    }
  } catch {
    /* noop */
  }
}

export type MetricRow = {
  id: string;
  entity: string;
  entity_id: string | null;
  saved_at: string;
  acked_at: string | null;
  propagation_ms: number | null;
  breached: boolean;
  actor_id: string | null;
};

/** Admin-only fetch of recent propagation metrics for the sync-health panel. */
export async function fetchRecentMetrics(limit = 50): Promise<MetricRow[]> {
  const { data } = await supabase
    .from("propagation_metrics" as never)
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data as unknown as MetricRow[]) ?? [];
}
