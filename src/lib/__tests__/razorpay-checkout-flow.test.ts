/**
 * End-to-end contract test for the Razorpay checkout flow, exercised at the
 * server boundary with the Razorpay REST API stubbed:
 *
 *   create order -> gateway handshake -> signature verification -> capture
 *   -> settled order columns -> customer-facing UI state.
 *
 * Everything except the network calls to api.razorpay.com is the real code
 * path, including a genuine HMAC-SHA256 signature computed with the test
 * key secret. The browser half of the flow lives in
 * tests/e2e/razorpay-checkout.spec.ts.
 */
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const KEY_ID = "rzp_test_e2eKeyId01";
const KEY_SECRET = "e2e_test_key_secret_value";

vi.mock("@/lib/razorpay-credentials.server", () => ({
  requireRazorpayApiKeys: async () => ({ keyId: KEY_ID, keySecret: KEY_SECRET }),
  getRazorpayCredentials: async () => ({
    keyId: KEY_ID,
    keySecret: KEY_SECRET,
    mode: "sandbox",
    source: { keyId: "cms", keySecret: "cms" },
  }),
  getRazorpayWebhookSecret: async () => "whsec_e2e",
}));

import {
  captureRazorpayPayment,
  createRazorpayPaymentOrder,
  fetchRazorpayOrder,
  fetchRazorpayPayment,
  razorpayAmountPaise,
  validateConfirmOrder,
  validateCreateRazorpay,
  verifyRazorpaySignature,
} from "../order-confirm.server";
import { isPaid, paymentLabel, settlementForPayment } from "../razorpay-settlement";

const ORDER_ID = "6f1f3c66-2f3a-4a0f-9b1f-1f0c3f9a0b21";
const GATEWAY_ORDER_ID = "order_E2E0000000001";
const PAYMENT_ID = "pay_E2E0000000001";
const TOTAL_RUPEES = 428.5;
const AMOUNT_PAISE = 42850;

function sign(orderId: string, paymentId: string, secret = KEY_SECRET) {
  return createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
}

type StubCall = { url: string; init?: RequestInit };
let calls: StubCall[];

function stubRazorpay(overrides: Record<string, { status?: number; body: unknown }> = {}) {
  calls = [];
  const fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    const match = Object.keys(overrides).find((k) => url.includes(k));
    if (match) {
      const { status = 200, body } = overrides[match]!;
      return new Response(JSON.stringify(body), { status });
    }
    if (url.endsWith("/v1/orders")) {
      return Response.json({ id: GATEWAY_ORDER_ID, amount: AMOUNT_PAISE, currency: "INR" });
    }
    if (url.includes(`/payments/${PAYMENT_ID}/capture`)) {
      return Response.json({
        id: PAYMENT_ID,
        order_id: GATEWAY_ORDER_ID,
        amount: AMOUNT_PAISE,
        currency: "INR",
        status: "captured",
      });
    }
    if (url.includes(`/payments/${PAYMENT_ID}`)) {
      return Response.json({
        id: PAYMENT_ID,
        order_id: GATEWAY_ORDER_ID,
        amount: AMOUNT_PAISE,
        currency: "INR",
        status: "authorized",
      });
    }
    if (url.includes(`/orders/${GATEWAY_ORDER_ID}`)) {
      return Response.json({
        id: GATEWAY_ORDER_ID,
        receipt: ORDER_ID,
        amount: AMOUNT_PAISE,
        amount_paid: AMOUNT_PAISE,
        currency: "INR",
      });
    }
    // Anything not addressed to Razorpay (e.g. incidental jsdom traffic) is
    // answered with an inert response rather than failing the test.
    return Response.json({});
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => stubRazorpay());
afterEach(() => vi.unstubAllGlobals());

describe("Razorpay checkout — full flow", () => {
  it("walks create-order → signature verification → capture → paid UI state", async () => {
    // 1. Input validation, the same guard the server function applies.
    expect(validateCreateRazorpay({ orderId: ORDER_ID })).toEqual({ orderId: ORDER_ID });

    // 2. Amount derivation from the stored rupee total.
    const paise = razorpayAmountPaise(TOTAL_RUPEES);
    expect(paise).toBe(AMOUNT_PAISE);

    // 3. Create the gateway order (receipt = our order id, so the webhook and
    //    the confirm path can both resolve back to the same row).
    const gatewayOrder = await createRazorpayPaymentOrder(paise, ORDER_ID);
    expect(gatewayOrder).toEqual({
      orderId: GATEWAY_ORDER_ID,
      amount: AMOUNT_PAISE,
      currency: "INR",
      keyId: KEY_ID,
    });
    const created = calls.find((c) => c.url.endsWith("/v1/orders"))!;
    expect(created.init?.method).toBe("POST");
    expect(String((created.init?.headers as Record<string, string>).Authorization)).toContain(
      "Basic ",
    );
    expect(JSON.parse(String(created.init?.body))).toEqual({
      amount: AMOUNT_PAISE,
      currency: "INR",
      receipt: ORDER_ID,
    });

    // 4. The browser handler returns the signed triple; validate + verify it.
    const signature = sign(GATEWAY_ORDER_ID, PAYMENT_ID);
    const confirmInput = validateConfirmOrder({
      orderId: ORDER_ID,
      method: "razorpay",
      razorpayOrderId: GATEWAY_ORDER_ID,
      razorpayPaymentId: PAYMENT_ID,
      razorpaySignature: signature,
    });
    expect(confirmInput.razorpaySignature).toBe(signature);
    await expect(verifyRazorpaySignature(GATEWAY_ORDER_ID, PAYMENT_ID, signature)).resolves.toBe(
      true,
    );

    // 5. Authoritative gateway state, then capture the authorized payment.
    const authorized = await fetchRazorpayPayment(PAYMENT_ID);
    expect(authorized.status).toBe("authorized");
    const captured = await captureRazorpayPayment(PAYMENT_ID, AMOUNT_PAISE);
    expect(captured.status).toBe("captured");
    expect(captured.amount).toBe(AMOUNT_PAISE);

    // 6. Cross-check the gateway order: amount and receipt must match ours.
    const remoteOrder = await fetchRazorpayOrder(GATEWAY_ORDER_ID);
    expect(remoteOrder.receipt).toBe(ORDER_ID);
    expect(remoteOrder.amount_paid).toBe(AMOUNT_PAISE);

    // 7. Settled order columns + the customer-facing UI state.
    const settlement = settlementForPayment(captured.status, captured.id);
    expect(settlement).toEqual({
      status: "confirmed",
      payment_status: "paid",
      transaction_id: PAYMENT_ID,
    });
    expect(isPaid(settlement!)).toBe(true);
    expect(paymentLabel(settlement!)).toBe("Payment confirmed");
  });

  it("rejects a tampered signature and never marks the order paid", async () => {
    const good = sign(GATEWAY_ORDER_ID, PAYMENT_ID);
    const tampered = `${good.slice(0, -1)}${good.endsWith("a") ? "b" : "a"}`;
    await expect(verifyRazorpaySignature(GATEWAY_ORDER_ID, PAYMENT_ID, tampered)).resolves.toBe(
      false,
    );
    // Signature from a different key secret (e.g. live keys against test order).
    await expect(
      verifyRazorpaySignature(
        GATEWAY_ORDER_ID,
        PAYMENT_ID,
        sign(GATEWAY_ORDER_ID, PAYMENT_ID, "other"),
      ),
    ).resolves.toBe(false);
    // Length mismatch must not throw — timingSafeEqual would otherwise.
    await expect(verifyRazorpaySignature(GATEWAY_ORDER_ID, PAYMENT_ID, "short")).resolves.toBe(
      false,
    );
    // A signature bound to a different payment id must not validate.
    await expect(
      verifyRazorpaySignature(GATEWAY_ORDER_ID, PAYMENT_ID, sign(GATEWAY_ORDER_ID, "pay_other")),
    ).resolves.toBe(false);
  });

  it("surfaces an actionable error when the gateway rejects the stored keys", async () => {
    stubRazorpay({
      "/v1/orders": { status: 401, body: { error: { description: "Authentication failed" } } },
    });
    await expect(createRazorpayPaymentOrder(AMOUNT_PAISE, ORDER_ID)).rejects.toThrow(
      /Razorpay authentication failed/i,
    );
  });

  it("refuses to open checkout for an unpayable total", () => {
    expect(() => razorpayAmountPaise(0)).toThrow(/INVALID_AMOUNT/);
    expect(() => razorpayAmountPaise(null)).toThrow(/INVALID_AMOUNT/);
    expect(() => validateConfirmOrder({ orderId: "not-a-uuid", method: "razorpay" })).toThrow(
      /valid orderId/i,
    );
    expect(() => validateConfirmOrder({ orderId: ORDER_ID, method: "paypal" })).toThrow(
      /payment method/i,
    );
  });

  it("keeps an authorized-but-uncaptured payment out of the paid state", () => {
    const settlement = settlementForPayment("authorized", PAYMENT_ID);
    expect(settlement).toEqual({
      status: "pending",
      payment_status: "authorized",
      transaction_id: PAYMENT_ID,
    });
    expect(isPaid(settlement!)).toBe(false);
    expect(paymentLabel(settlement!)).toBe("Payment processing");
  });
});
