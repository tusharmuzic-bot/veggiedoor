/**
 * Duplicate-order safety for the Razorpay handshake.
 *
 * Simulates the two ways a customer can double-charge themselves:
 *   1. double-submit  — two create-order calls in flight at once
 *   2. refresh        — a later create-order call for the same order
 *
 * Both must reuse the single stored gateway order id.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const KEY_ID = "rzp_test_dupGuard01";

vi.mock("@/lib/razorpay-credentials.server", () => ({
  getRazorpayCredentials: async () => ({ keyId: KEY_ID, keySecret: "secret", mode: "sandbox" }),
  requireRazorpayApiKeys: async () => ({ keyId: KEY_ID, keySecret: "secret" }),
}));

vi.mock("@/lib/payment-audit.server", () => ({
  paymentLog: () => undefined,
  recordPaymentEvent: async () => undefined,
}));

let gatewayCalls = 0;
vi.mock("@/lib/order-confirm.server", () => ({
  createRazorpayPaymentOrder: async (amountPaise: number) => {
    gatewayCalls += 1;
    return {
      orderId: `order_gateway_${gatewayCalls}`,
      amount: amountPaise,
      currency: "INR",
      keyId: KEY_ID,
    };
  },
  razorpayAmountPaise: (total: number) => Math.round(total * 100),
}));

// Minimal in-memory `payment_intents` table with the unique-key behaviour
// the real schema enforces on `idempotency_key`.
const rows: Array<Record<string, unknown>> = [];
let raceOnNextInsert = false;
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => {
      let key: string | null = null;
      const api = {
        select: () => api,
        eq: (_col: string, value: string) => {
          key = value;
          return api;
        },
        maybeSingle: async () => ({
          data: rows.find((r) => r.idempotency_key === key) ?? null,
          error: null,
        }),
        insert: async (row: Record<string, unknown>) => {
          if (raceOnNextInsert) {
            // A competing in-flight request won between our SELECT and INSERT.
            raceOnNextInsert = false;
            rows.push({ ...row, razorpay_order_id: "order_gateway_racer" });
            return { error: { message: "duplicate key value violates unique constraint" } };
          }
          if (rows.some((r) => r.idempotency_key === row.idempotency_key)) {
            return { error: { message: "duplicate key value violates unique constraint" } };
          }
          rows.push(row);
          return { error: null };
        },
      };
      return api;
    },
  },
}));

import { getOrCreateRazorpayOrder, intentKey } from "../payment-idempotency.server";

describe("prepayment validation prevents duplicate Razorpay orders", () => {
  beforeEach(() => {
    rows.length = 0;
    gatewayCalls = 0;
    raceOnNextInsert = false;
  });

  it("double-submit adopts the winning gateway order instead of creating a second", async () => {
    raceOnNextInsert = true;
    const result = await getOrCreateRazorpayOrder("VG-1001", 52400);
    expect(result.orderId).toBe("order_gateway_racer");
    expect(result.reused).toBe(true);
    expect(rows).toHaveLength(1);

    // The losing request must never leave a second intent behind.
    const again = await getOrCreateRazorpayOrder("VG-1001", 52400);
    expect(again.orderId).toBe("order_gateway_racer");
    expect(again.reused).toBe(true);
    expect(rows).toHaveLength(1);
  });


  it("refresh reuses the stored gateway order", async () => {
    const first = await getOrCreateRazorpayOrder("VG-1002", 33300);
    expect(first.reused).toBe(false);

    const afterRefresh = await getOrCreateRazorpayOrder("VG-1002", 33300);
    expect(afterRefresh.reused).toBe(true);
    expect(afterRefresh.orderId).toBe(first.orderId);
    expect(afterRefresh.amount).toBe(33300);
    expect(gatewayCalls).toBe(1);
  });

  it("a genuinely different validated amount is a different intent", async () => {
    const a = await getOrCreateRazorpayOrder("VG-1003", 10000);
    const b = await getOrCreateRazorpayOrder("VG-1003", 12000);
    expect(a.orderId).not.toBe(b.orderId);
    expect(intentKey("VG-1003", 10000)).not.toBe(intentKey("VG-1003", 12000));
    expect(gatewayCalls).toBe(2);
  });
});
