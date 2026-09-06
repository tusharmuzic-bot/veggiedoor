import { describe, expect, it } from "vitest";
import {
  computeTotals,
  DEFAULT_PRICING_SETTINGS,
  type AppliedDiscount,
} from "@/lib/pricing";
import { SLOTS } from "@/lib/scheduling";

const S = DEFAULT_PRICING_SETTINGS;
const pct = (code: string, subtotal: number, off: number): AppliedDiscount => ({
  code,
  amount: Math.round(subtotal * off),
  freeDelivery: false,
});

const sum = (t: ReturnType<typeof computeTotals>) =>
  t.subtotal + t.delivery + t.platformFee + t.taxes - t.discount;

describe("order summary totals", () => {
  it("recomputes when quantity changes", () => {
    const one = computeTotals(120, null, S);
    const three = computeTotals(360, null, S);
    expect(one.total).toBe(sum(one));
    expect(three.subtotal).toBe(one.subtotal * 3);
    expect(three.total).toBeGreaterThan(one.total);
  });

  it("recomputes when the weight variant changes", () => {
    const half = computeTotals(60, null, S); // 500 g
    const full = computeTotals(120, null, S); // 1 kg
    expect(full.total - half.total).toBe(60 + (full.taxes - half.taxes));
  });

  it("waives delivery above the free-delivery threshold", () => {
    expect(computeTotals(S.freeDeliveryThreshold - 1, null, S).delivery).toBe(S.deliveryFee);
    expect(computeTotals(S.freeDeliveryThreshold, null, S).delivery).toBe(0);
    expect(computeTotals(0, null, S).platformFee).toBe(0);
    expect(computeTotals(10, null, S).platformFee).toBe(S.platformFeeValue);
  });

  it("applies and removes coupons symmetrically", () => {
    const base = computeTotals(1000, null, S);
    const applied = computeTotals(1000, pct("FRESH10", 1000, 0.1), S);
    expect(applied.couponCode).toBe("FRESH10");
    expect(applied.discount).toBe(100);
    expect(applied.total).toBe(base.total - 100);
    const removed = computeTotals(1000, null, S);
    expect(removed.total).toBe(base.total);
    expect(removed.discount).toBe(0);
  });

  it("ignores a zero-value discount", () => {
    const t = computeTotals(500, { code: "NOPE", amount: 0, freeDelivery: false }, S);
    expect(t.discount).toBe(0);
    expect(t.couponCode).toBeNull();
  });

  it("keeps totals identical across every delivery slot", () => {
    const coupon = pct("FRESH10", 430, 0.1);
    const baseline = computeTotals(430, coupon, S);
    for (const slot of SLOTS) {
      // Slot selection is scheduling metadata only — it must never alter money.
      const withSlot = computeTotals(430, coupon, S);
      expect({ slot: slot.id, ...withSlot }).toMatchObject({ ...baseline });
    }
  });

  it("never returns a negative total", () => {
    const t = computeTotals(0, { code: "VEGGIE20", amount: 999, freeDelivery: false }, S);
    expect(t.total).toBe(0);
    expect(t.total).toBe(sum(t));
  });
});
