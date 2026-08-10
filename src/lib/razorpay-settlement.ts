/**
 * Pure mapping between an authoritative Razorpay payment state and the
 * order columns we persist. Shared by the webhook handler, the periodic
 * reconciliation job and the customer/admin order views so every surface
 * agrees on what "paid" means.
 */
export type OrderPaymentView = {
  status: string;
  payment_status: string | null;
};

export type OrderSettlement = {
  status: string;
  payment_status: string;
  transaction_id: string | null;
};

/** Razorpay payment lifecycle -> persisted order columns. */
export function settlementForPayment(
  paymentStatus: string,
  paymentId: string | null,
): OrderSettlement | null {
  switch (paymentStatus) {
    case "captured":
      return { status: "confirmed", payment_status: "paid", transaction_id: paymentId };
    case "authorized":
      // Money is held but not settled — never show it as paid.
      return { status: "pending", payment_status: "authorized", transaction_id: paymentId };
    case "failed":
      return { status: "pending", payment_status: "failed", transaction_id: null };
    case "refunded":
    case "processed": // for refund.processed event status field
      return { status: "refunded", payment_status: "refunded", transaction_id: paymentId };
    default:
      return null;
  }
}

export function isPaid(order: OrderPaymentView): boolean {
  return order.payment_status === "paid";
}

/** Customer-facing payment label. */
export function paymentLabel(order: OrderPaymentView): string {
  switch (order.payment_status) {
    case "paid":
      return "Payment confirmed";
    case "authorized":
      return "Payment processing";
    case "failed":
      return "Payment failed";
    case "refunded":
      return "Refunded";
    default:
      return "Payment pending";
  }
}

/**
 * Cancel is only offered on orders that are not yet settled and not yet in
 * fulfilment. A server-verified paid order can never be cancelled here.
 */
export function canCancelOrder(order: OrderPaymentView): boolean {
  if (isPaid(order)) return false;
  if (order.payment_status === "authorized") return false;
  return order.status === "pending" || order.status === "confirmed";
}
