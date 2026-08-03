import { describe, it, expect, beforeEach } from "vitest";
import { syncHealth } from "./sync-health";

describe("sync-health telemetry", () => {
  beforeEach(() => syncHealth.clear());

  it("records invalidations and exposes them via snapshot", () => {
    syncHealth.recordInvalidation("products");
    const snap = syncHealth.snapshot();
    expect(snap.events).toHaveLength(1);
    expect(snap.events[0].kind).toBe("invalidation");
    expect(snap.events[0].table).toBe("products");
    expect(snap.lastInvalidationAt).toBeTruthy();
  });

  it("counts errors separately", () => {
    syncHealth.recordError("realtime dropped");
    syncHealth.recordError("timeout");
    expect(syncHealth.snapshot().errorCount).toBe(2);
  });

  it("notifies subscribers when events land", () => {
    let n = 0;
    const off = syncHealth.subscribe(() => n++);
    syncHealth.setStatus("subscribed");
    syncHealth.recordBroadcast("categories");
    off();
    expect(n).toBeGreaterThanOrEqual(2);
  });
});
