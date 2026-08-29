import { describe, expect, it } from "vitest";
import { amountToString, formatINR, fromPaise, rupees, toPaise } from "@/lib/utils";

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
    expect(formatINR(1234)).toContain("1,234");
    expect(formatINR(1234.5)).toContain(".50");
  });

  it("rejects non-finite amounts", () => {
    expect(() => rupees(Number.NaN)).toThrow(TypeError);
    expect(() => toPaise(Number.POSITIVE_INFINITY)).toThrow(TypeError);
  });
});
