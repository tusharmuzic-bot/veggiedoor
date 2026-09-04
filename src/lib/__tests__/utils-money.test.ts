import { describe, expect, it } from "vitest";
import { amountToString, formatINR, fromPaise, rupees, toPaise } from "@/lib/utils";
import { computeTotals } from "@/lib/pricing";
import { formatINR as formatCatalogINR } from "@/lib/veggie-data";

function displayedPaise(value: number): number {
  const numeric = formatINR(value).replace(/[^\d.-]/g, "");
  return toPaise(Number(numeric));
}

describe("money typing helpers", () => {
  it("converts rupees to integer paise", () => {
    expect(toPaise(rupees(120))).toBe(12000);
    expect(toPaise(120.005)).toBe(12001);
    expect(fromPaise(12345)).toBe(123.45);
  });

  it("forces an explicit number -> string conversion", () => {
    const s: string = amountToString(430);
    expect(s).toBe("430.00");
    expect(typeof s).toBe("string");
  });

  it("formats INR for display", () => {
    expect(formatINR(1234)).toBe("₹1,234");
    expect(formatINR(1234.5)).toBe("₹1,234.50");
    expect(formatINR(0.01)).toBe("₹0.01");
    expect(formatINR(99.99)).toBe("₹99.99");
  });

  it.each([0, 1, 2, 10, 99, 100, 101, 999, 12345, 99999999])(
    "round-trips %i paise without losing or adding a paisa",
    (paise) => {
      const amount = fromPaise(paise);
      expect(toPaise(amount)).toBe(paise);
      expect(amountToString(amount)).toBe((paise / 100).toFixed(2));
      expect(displayedPaise(amount)).toBe(paise);
    },
  );

  it("keeps every public INR formatter consistent", () => {
    for (const paise of [0, 1, 10, 99, 100, 12345, 123456789]) {
      const amount = fromPaise(paise);
      expect(formatCatalogINR(amount)).toBe(formatINR(amount));
    }
  });

  it("displays a totals breakdown that reconciles exactly to the final total", () => {
    for (const coupon of [null, { code: "SAVE10", amount: 10, freeDelivery: false }, { code: "FREESHIP", amount: 0, freeDelivery: true }]) {
      for (const subtotal of [1, 48, 498, 499, 1234]) {
        const totals = computeTotals(subtotal, coupon);
        const displayedComponents =
          displayedPaise(totals.subtotal) +
          displayedPaise(totals.delivery) +
          displayedPaise(totals.platformFee) +
          displayedPaise(totals.taxes) -
          displayedPaise(totals.discount);

        expect(displayedComponents).toBe(displayedPaise(totals.total));
      }
    }
  });

  it("rejects non-finite amounts", () => {
    expect(() => rupees(Number.NaN)).toThrow(TypeError);
    expect(() => toPaise(Number.POSITIVE_INFINITY)).toThrow(TypeError);
  });
});
