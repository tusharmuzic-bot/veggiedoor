import { describe, it, expect } from "vitest";
import { computeTotals, DEFAULT_PRICING_SETTINGS, type AppliedDiscount } from "@/lib/pricing";
const s = { ...DEFAULT_PRICING_SETTINGS, taxEnabled: false, taxRate: 0 };
describe("A-F", () => {
  it("A: 100 no coupon = 148", () => {
    const t = computeTotals(100, s);
    expect([t.delivery, t.platformFee, t.total]).toEqual([39, 9, 148]);
  });
  it("B: 10% product-only coupon = 138", () => {
    const d: AppliedDiscount = { code: "SAVE10", amount: 10, freeDelivery: false, label: "10% off" };
    const t = computeTotals(100, s, { discount: d });
    expect([t.discount, t.delivery, t.platformFee, t.total]).toEqual([10, 39, 9, 138]);
  });
  it("C: free delivery threshold", () => {
    const t = computeTotals(600, s);
    expect(t.delivery).toBe(0);
  });
  it("D: free-delivery coupon", () => {
    const d: AppliedDiscount = { code: "FREESHIP", amount: 0, freeDelivery: true, label: "Free delivery" };
    const t = computeTotals(100, s, { discount: d });
    expect(t.delivery).toBe(0);
    expect(t.total).toBe(109);
  });
  it("E: express delivery", () => {
    const t = computeTotals(100, s, { express: true });
    expect(t.delivery).toBe(59);
  });
  it("F: discount never exceeds subtotal", () => {
    const d: AppliedDiscount = { code: "BIG", amount: 500, freeDelivery: false, label: "big" };
    const t = computeTotals(100, s, { discount: d });
    expect(t.discount).toBeLessThanOrEqual(100);
    expect(t.total).toBeGreaterThanOrEqual(0);
  });
});
