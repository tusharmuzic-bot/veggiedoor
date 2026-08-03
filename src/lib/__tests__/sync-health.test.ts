import { describe, expect, it, beforeEach } from "vitest";
import { syncHealth, getLoopMetrics, __resetSyncHealthForTests } from "@/lib/sync-health";

describe("useSyncHealth snapshot", () => {
  beforeEach(() => __resetSyncHealthForTests());

  it("returns a stable reference between emits when nothing changed", () => {
    const a = syncHealth.snapshot();
    const b = syncHealth.snapshot();
    expect(a).toBe(b);
  });

  it("returns a new reference only after a mutation", () => {
    const before = syncHealth.snapshot();
    syncHealth.recordInvalidation("products");
    const after = syncHealth.snapshot();
    expect(after).not.toBe(before);
    // But subsequent reads without a mutation are stable again.
    expect(syncHealth.snapshot()).toBe(after);
  });

  it("setStatus with the same value does not churn the snapshot", () => {
    syncHealth.setStatus("subscribed");
    const s1 = syncHealth.snapshot();
    syncHealth.setStatus("subscribed");
    const s2 = syncHealth.snapshot();
    expect(s2).toBe(s1);
  });

  it("subscribers see the same snapshot reference across passive reads", () => {
    const seen: unknown[] = [];
    const unsub = syncHealth.subscribe(() => seen.push(syncHealth.snapshot()));
    syncHealth.recordBroadcast("categories");
    syncHealth.recordBroadcast("categories");
    unsub();
    expect(seen.length).toBe(2);
    // Two distinct emits ⇒ two distinct snapshots.
    expect(seen[0]).not.toBe(seen[1]);
    // But a read *between* mutations is stable.
    const r1 = syncHealth.snapshot();
    const r2 = syncHealth.snapshot();
    expect(r1).toBe(r2);
  });

  it("flags a render loop when emits exceed the threshold in a short window", () => {
    for (let i = 0; i < 60; i++) syncHealth.recordFocusRefetch();
    const m = getLoopMetrics();
    expect(m.loopDetections).toBeGreaterThanOrEqual(1);
    expect(m.peakEmitsPerSec).toBeGreaterThanOrEqual(50);
  });
});
