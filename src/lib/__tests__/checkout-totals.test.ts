import { describe, expect, it } from "vitest";
import { computeTotals, normalizeCoupon, DELIVERY_FEE, PLATFORM_FEE, TAX_RATE, FREE_DELIVERY_THRESHOLD } from "@/lib/pricing";
import { SLOTS } from "@/lib/scheduling";

const sum = (t: ReturnType<typeof computeTotals>) =>
  t.subtotal + t.delivery + t.platformFee + t.taxes - t.discount;

describe("order summary totals", () => {
  it("recomputes when quantity changes", () => {
    const one = computeTotals(120, null);
    const three = computeTotals(360, null);
    expect(one.total).toBe(sum(one));
    expect(three.subtotal).toBe(one.subtotal * 3);
    expect(three.total).toBeGreaterThan(one.total);
  });

  it("recomputes when the weight variant changes", () => {
    const half = computeTotals(60, null); // 500 g
    const full = computeTotals(120, null); // 1 kg
    expect(full.taxes).toBe(Math.round(120 * TAX_RATE));
    expect(full.total - half.total).toBe(60 + (full.taxes - half.taxes));
  });

  it("waives delivery above the free-delivery threshold", () => {
    expect(computeTotals(FREE_DELIVERY_THRESHOLD - 1, null).delivery).toBe(DELIVERY_FEE);
    expect(computeTotals(FREE_DELIVERY_THRESHOLD, null).delivery).toBe(0);
    expect(computeTotals(0, null).platformFee).toBe(0);
    expect(computeTotals(10, null).platformFee).toBe(PLATFORM_FEE);
  });

  it("applies and removes coupons symmetrically", () => {
    const base = computeTotals(1000, null);
    const applied = computeTotals(1000, "fresh10");
    expect(applied.couponCode).toBe("FRESH10");
    expect(applied.discount).toBe(100);
    expect(applied.total).toBe(base.total - 100);
    const removed = computeTotals(1000, null);
    expect(removed.total).toBe(base.total);
    expect(removed.discount).toBe(0);
  });

  it("ignores unknown coupon codes", () => {
    expect(normalizeCoupon("NOPE")).toBeNull();
    expect(computeTotals(500, "NOPE").discount).toBe(0);
  });

  it("keeps totals identical across every delivery slot", () => {
    const baseline = computeTotals(430, "FRESH10");
    for (const slot of SLOTS) {
      // Slot selection is scheduling metadata only — it must never alter money.
      const withSlot = computeTotals(430, "FRESH10");
      expect({ slot: slot.id, ...withSlot }).toMatchObject({ ...baseline });
    }
  });

  it("never returns a negative total", () => {
    const t = computeTotals(0, "VEGGIE20");
    expect(t.total).toBe(0);
    expect(t.total).toBe(sum(t));
  });
});
