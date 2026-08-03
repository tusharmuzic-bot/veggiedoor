import { describe, expect, it } from "vitest";
import { canCancelOrder, paymentLabel, settlementForPayment } from "./razorpay-settlement";
import { razorpayAmountPaise } from "./order-confirm.server";

describe("Razorpay order settlement", () => {
  it("converts rupee totals to an integer paise amount", () => {
    expect(razorpayAmountPaise(216)).toBe(21600);
    expect(razorpayAmountPaise("197.50")).toBe(19750);
    expect(() => razorpayAmountPaise(0)).toThrow("no valid payable total");
    expect(() => razorpayAmountPaise(Number.NaN)).toThrow("no valid payable total");
  });

  it("confirms only captured payments and removes cancellation", () => {
    const settled = settlementForPayment("captured", "pay_verified");

    expect(settled).toEqual({
      status: "confirmed",
      payment_status: "paid",
      transaction_id: "pay_verified",
    });
    expect(paymentLabel(settled as NonNullable<typeof settled>)).toBe("Payment confirmed");
    expect(canCancelOrder(settled as NonNullable<typeof settled>)).toBe(false);
  });

  it("does not present an authorized payment as paid or cancellable", () => {
    const authorized = settlementForPayment("authorized", "pay_held");

    expect(authorized?.payment_status).toBe("authorized");
    expect(paymentLabel(authorized as NonNullable<typeof authorized>)).toBe("Payment processing");
    expect(canCancelOrder(authorized as NonNullable<typeof authorized>)).toBe(false);
  });

  it("keeps failed payments pending and cancellable", () => {
    const failed = settlementForPayment("failed", "pay_failed");

    expect(failed?.payment_status).toBe("failed");
    expect(paymentLabel(failed as NonNullable<typeof failed>)).toBe("Payment failed");
    expect(canCancelOrder(failed as NonNullable<typeof failed>)).toBe(true);
  });
});
