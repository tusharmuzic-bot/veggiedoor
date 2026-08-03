import { createHmac, timingSafeEqual } from "crypto";

export type PaymentMethod = "cod" | "razorpay";

export type CreateRazorpayInput = { orderId: string };
export type ConfirmOrderInput = {
  orderId: string;
  method: PaymentMethod;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  razorpaySignature?: string | null;
};

/** Converts a stored rupee total to Razorpay's integer paise amount. */
export function razorpayAmountPaise(total: unknown): number {
  const rupees = typeof total === "number" ? total : Number(total);
  const paise = Math.round(rupees * 100);
  if (!Number.isFinite(rupees) || !Number.isSafeInteger(paise) || paise < 100) {
    throw new Error(
      `INVALID_AMOUNT: this order has no valid payable total (computed ${
        Number.isFinite(rupees) ? `₹${rupees}` : "a non-numeric amount"
      }; Razorpay needs at least ₹1). Please refresh your basket and try again.`,
    );
  }
  return paise;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validateCreateRazorpay(input: unknown): CreateRazorpayInput {
  const raw = (input ?? {}) as Record<string, unknown>;
  const orderId = typeof raw.orderId === "string" ? raw.orderId : "";
  if (!UUID_RE.test(orderId)) throw new Error("A valid orderId is required");
  return { orderId };
}

export function validateConfirmOrder(input: unknown): ConfirmOrderInput {
  const raw = (input ?? {}) as Record<string, unknown>;
  const orderId = typeof raw.orderId === "string" ? raw.orderId : "";
  if (!UUID_RE.test(orderId)) throw new Error("A valid orderId is required");
  const method = raw.method === "cod" ? "cod" : raw.method === "razorpay" ? "razorpay" : null;
  if (!method) throw new Error("Invalid payment method");
  const text = (value: unknown) =>
    typeof value === "string" && value.trim() ? value.trim().slice(0, 160) : null;
  return {
    orderId,
    method,
    razorpayOrderId: text(raw.razorpayOrderId),
    razorpayPaymentId: text(raw.razorpayPaymentId),
    razorpaySignature: text(raw.razorpaySignature),
  };
}

async function razorpayCredentials() {
  const { requireRazorpayApiKeys } = await import("@/lib/razorpay-credentials.server");
  return requireRazorpayApiKeys();
}

export async function createRazorpayPaymentOrder(amountPaise: number, receipt: string) {
  const { keyId, keySecret } = await razorpayCredentials();
  const { getRazorpayCredentials } = await import("@/lib/razorpay-credentials.server");
  const { source } = await getRazorpayCredentials();
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ amount: amountPaise, currency: "INR", receipt }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    let description = "";
    try {
      description =
        (JSON.parse(detail) as { error?: { description?: string } }).error?.description ?? "";
    } catch {
      description = "";
    }
    console.error("[razorpay] create order failed", {
      status: response.status,
      description,
      source,
    });
    throw new Error(
      response.status === 401
        ? `Razorpay authentication failed: the ${source.keyId === "cms" ? "keys saved in Admin → Payment config" : "environment Razorpay keys"} were rejected (key id starts with "${keyId.slice(0, 8)}"). Save a valid Key ID + Key Secret pair from the same Razorpay account and mode in Admin → Payment config.`
        : `Could not start Razorpay payment${description ? `: ${description}` : ""}`,
    );
  }
  const order = (await response.json()) as { id?: string; amount?: number; currency?: string };
  if (!order.id || order.amount !== amountPaise || order.currency !== "INR") {
    throw new Error("Razorpay returned an invalid order");
  }
  return { orderId: order.id, amount: order.amount, currency: order.currency, keyId };
}

export async function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string,
): Promise<boolean> {
  const { keySecret } = await razorpayCredentials();
  const expected = createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex");
  const actualBuffer = Buffer.from(signature, "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");
  return (
    actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer)
  );
}

export async function fetchRazorpayPayment(paymentId: string) {
  const { keyId, keySecret } = await razorpayCredentials();
  const response = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`,
    {
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      },
    },
  );
  if (!response.ok) throw new Error("Could not verify Razorpay payment");
  return response.json() as Promise<{
    id: string;
    order_id: string;
    amount: number;
    currency: string;
    status: string;
  }>;
}

export async function captureRazorpayPayment(paymentId: string, amount: number) {
  const { keyId, keySecret } = await razorpayCredentials();
  const response = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/capture`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ amount, currency: "INR" }),
    },
  );
  if (!response.ok) throw new Error("Could not capture Razorpay payment");
  return response.json() as Promise<{
    id: string;
    order_id: string;
    amount: number;
    currency: string;
    status: string;
  }>;
}

export async function fetchRazorpayOrder(orderId: string) {
  const { keyId, keySecret } = await razorpayCredentials();
  const response = await fetch(
    `https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`,
    {
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      },
    },
  );
  if (!response.ok) throw new Error("Could not verify Razorpay order");
  return response.json() as Promise<{
    id: string;
    receipt: string;
    amount: number;
    amount_paid: number;
    currency: string;
  }>;
}
/** All payments Razorpay has recorded against a gateway order id. */
export async function fetchRazorpayOrderPayments(orderId: string) {
  const { keyId, keySecret } = await razorpayCredentials();
  const response = await fetch(
    `https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}/payments`,
    {
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      },
    },
  );
  if (!response.ok) throw new Error("Could not list Razorpay payments for this order");
  const body = (await response.json()) as {
    items?: Array<{
      id: string;
      order_id: string;
      amount: number;
      currency: string;
      status: string;
      created_at?: number;
    }>;
  };
  return body.items ?? [];
}
