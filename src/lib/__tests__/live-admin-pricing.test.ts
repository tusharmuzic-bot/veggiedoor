import { describe, it, expect } from "vitest";
import { computeTotals, pricingSettingsFromRow } from "@/lib/pricing";
const row = { delivery_enabled: true, delivery_fee: 39, express_delivery_fee: 59, free_delivery_threshold: 499, platform_fee_enabled: true, platform_fee_type: "fixed", platform_fee_value: 9, platform_fee_min: 0, platform_fee_max: null, tax_enabled: false, tax_rate: 0 };
describe("live admin pricing", () => {
  const s = pricingSettingsFromRow(row as never);
  it("100 -> 148", () => expect(computeTotals(100, null, s).total).toBe(148));
  it("10% product coupon -> 138", () =>
    expect(computeTotals(100, { code: "T", amount: 10, freeDelivery: false, label: null }, s).total).toBe(138));
  it("free delivery threshold", () => expect(computeTotals(600, null, s).total).toBe(609));
});
