import { describe, expect, it } from "vitest";
import { findCoveringZone, haversineKm } from "./coverage";
import type { DeliveryZone } from "./delivery-zones";

const zones: DeliveryZone[] = [
  {
    id: "central",
    name: "Central Jammu",
    slug: "central-jammu",
    pincode: "180004",
    eta_window: "60–90 min",
    delivery_mode: "instant",
    is_serviceable: true,
    delivery_fee_override: null,
    sort_order: 1,
    latitude: 32.7266,
    longitude: 74.857,
    radius_km: 3,
    priority: 0,
    express_delivery_fee_override: null,
    free_delivery_threshold_override: null,
    minimum_order_value: 0,
    surcharge: 0,
    daily_order_capacity: null,
    auto_pause_when_full: true,
    operating_days: [0, 1, 2, 3, 4, 5, 6],
    opens_at: null,
    closes_at: null,
    paused_until: null,
    customer_notice: null,
  },
];

describe("delivery coverage", () => {
  it("calculates zero distance for identical points", () => {
    expect(haversineKm({ lat: 32.7266, lng: 74.857 }, { lat: 32.7266, lng: 74.857 })).toBe(0);
  });

  it("uses a configured radius before PIN fallback", () => {
    const result = findCoveringZone(zones, 32.727, 74.858, "999999");
    expect(result.covered).toBe(true);
    expect(result.matchedBy).toBe("radius");
    expect(result.zone?.id).toBe("central");
  });

  it("falls back to the active PIN when coordinates are outside", () => {
    const result = findCoveringZone(zones, 28.6139, 77.209, "180004");
    expect(result.covered).toBe(true);
    expect(result.matchedBy).toBe("pincode");
  });

  it("rejects uncovered coordinates and PINs", () => {
    expect(findCoveringZone(zones, 28.6139, 77.209, "110001").covered).toBe(false);
  });

  it("accepts a point inside the visible service circle when legacy zones have no centres", () => {
    const legacyZones = zones.map((zone) => ({ ...zone, latitude: null, longitude: null }));
    const result = findCoveringZone(legacyZones, 32.73, 74.86, "");
    expect(result.covered).toBe(true);
    expect(result.matchedBy).toBe("service-radius");
  });
});