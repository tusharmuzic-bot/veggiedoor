// Turns any checkout/gateway failure into a precise, actionable message so the
// customer (and admin reading the order) sees WHY Razorpay declined rather
// than a generic "total invalid".
export type PaymentErrorCode =
  | "invalid_amount"
  | "missing_key"
  | "order_mismatch"
  | "already_paid"
  | "not_authenticated"
  | "gateway_unavailable"
  | "payment_cancelled"
  | "declined"
  | "unknown";

export type PaymentErrorInfo = {
  code: PaymentErrorCode;
  title: string;
  detail: string;
  /** What the customer (or admin) can do next. */
  action: string;
  raw: string;
};

function messageOf(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  if (
    error &&
    typeof error === "object" &&
    typeof (error as { message?: unknown }).message === "string"
  ) {
    return (error as { message: string }).message;
  }
  return "";
}

export function classifyPaymentError(error: unknown): PaymentErrorInfo {
  const raw = messageOf(error).trim();
  const m = raw.toLowerCase();
  const base = { raw: raw || "No error detail was returned." };

  if (
    m.includes("invalid_amount") ||
    m.includes("no valid payable total") ||
    (m.includes("amount") && m.includes("minimum"))
  ) {
    return {
      ...base,
      code: "invalid_amount",
      title: "Razorpay rejected the amount",
      detail: raw || "The order total could not be converted into a valid charge.",
      action:
        "Your basket prices need refreshing. Reload the basket, or ask support to recalculate this order.",
    };
  }
  if (
    m.includes("not configured") ||
    m.includes("key_id") ||
    m.includes("missing key") ||
    m.includes("authentication failed") ||
    m.includes("unauthorized")
  ) {
    return {
      ...base,
      code: "missing_key",
      title: "Payment gateway is not configured",
      detail: raw || "Razorpay API keys are missing or rejected.",
      action: "This is on our side — the Razorpay keys need to be set in Admin → Payment config.",
    };
  }
  if (
    m.includes("does not match") ||
    m.includes("belongs to a different order") ||
    m.includes("signature") ||
    m.includes("mismatch")
  ) {
    return {
      ...base,
      code: "order_mismatch",
      title: "Payment could not be matched to this order",
      detail:
        raw ||
        "The gateway payment did not match the saved order (amount, currency or reference differs).",
      action:
        "Don't pay again — we're re-checking with Razorpay. Any charge is verified or auto-refunded.",
    };
  }
  if (m.includes("already paid")) {
    return {
      ...base,
      code: "already_paid",
      title: "This order is already paid",
      detail: raw,
      action: "Open your order status page to see the confirmation.",
    };
  }
  if (m.includes("sign in") || m.includes("unauthenticated") || m.includes("401")) {
    return {
      ...base,
      code: "not_authenticated",
      title: "Your session expired",
      detail: raw,
      action: "Sign in again and retry — your order reference is reused, not duplicated.",
    };
  }
  if (
    m.includes("could not load razorpay") ||
    m.includes("unavailable") ||
    m.includes("network") ||
    m.includes("failed to fetch")
  ) {
    return {
      ...base,
      code: "gateway_unavailable",
      title: "Razorpay checkout could not open",
      detail: raw,
      action: "Check your connection or disable blockers, then press Confirm again.",
    };
  }
  if (m.includes("cancel") || m.includes("closed by")) {
    return {
      ...base,
      code: "payment_cancelled",
      title: "Payment window was closed",
      detail: raw,
      action: "Press Confirm to reopen Razorpay — no duplicate order is created.",
    };
  }
  if (m.includes("declin") || m.includes("failed")) {
    return {
      ...base,
      code: "declined",
      title: "Razorpay declined the payment",
      detail: raw,
      action: "Try another card/UPI app, or choose cash on delivery.",
    };
  }
  return {
    ...base,
    code: "unknown",
    title: "Payment could not be completed",
    detail: raw || "The gateway returned no detail.",
    action: "Press Confirm to retry — your saved order reference is reused.",
  };
}
