import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  captureRazorpayPayment,
  fetchRazorpayOrder,
  fetchRazorpayPayment,
  validateConfirmOrder,
  validateCreateRazorpay,
  verifyRazorpaySignature,
} from "@/lib/order-confirm.server";
import { claimCapture, getOrCreateRazorpayOrder } from "@/lib/payment-idempotency.server";
import { reconcileOrderPayment, type ReconcileResult } from "@/lib/payment-reconcile.server";
import { recordPaymentEvent } from "@/lib/payment-audit.server";

export type ConfirmedOrder = {
  id: string;
  status: string;
  payment_status: string;
  transaction_id: string | null;
};

export const createRazorpayOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(validateCreateRazorpay)
  .handler(async ({ data, context }) => {
    const { data: order, error } = await context.supabase
      .from("orders")
      .select("id, user_id, total, payment_status")
      .eq("id", data.orderId)
      .eq("user_id", context.userId)
      .single();
    if (error || !order) throw new Error("Order not found");
    if (order.payment_status === "paid") throw new Error("Order is already paid");
    // Honour the gateway an admin selected in Admin → Payment config.
    const { getActiveProviderId } = await import("@/lib/payment-credentials.server");
    const activeGateway = await getActiveProviderId();
    if (activeGateway !== "razorpay") {
      const { getProviderSpec } = await import("@/lib/payment-providers");
      throw new Error(
        `GATEWAY_UNAVAILABLE: ${getProviderSpec(activeGateway)?.name ?? activeGateway} is the active payment gateway, but online card/UPI payment is only wired for Razorpay. Switch the active gateway back in Admin → Payment config.`,
      );
    }
    // Server-authoritative prepayment validation: recompute subtotal,
    // discount, delivery, fees and taxes from the catalog, repair drifted
    // stored totals and surface clear errors before any gateway call.
    const { validateOrderBeforePayment, PrepaymentValidationError } = await import(
      "@/lib/prepayment-validation.server"
    );
    const { logRazorpayAmountComputation } = await import("@/lib/order-reprice.server");
    let amountPaise: number;
    try {
      const validation = await validateOrderBeforePayment(order.id as string);
      amountPaise = validation.amountPaise;
    } catch (e) {
      await logRazorpayAmountComputation(order.id as string, 0);
      if (e instanceof PrepaymentValidationError) throw new Error(e.message);
      throw e;
    }
    // Structured server log + admin audit entry describing exactly how the
    // charged amount was derived (pricing mode per line, currency, rounding).
    await logRazorpayAmountComputation(order.id as string, amountPaise);
    // Idempotent: retries for the same order+validated amount reuse the gateway order.
    return getOrCreateRazorpayOrder(order.id, amountPaise);

  });

export const confirmOrderPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(validateConfirmOrder)
  .handler(async ({ data, context }): Promise<ConfirmedOrder> => {
    const { data: owned, error: ownErr } = await context.supabase
      .from("orders")
      .select("id, user_id, status, payment_status, payment_method, total, transaction_id")
      .eq("id", data.orderId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (ownErr) throw new Error(ownErr.message);
    if (!owned) throw new Error("Order not found");
    const storedMethod = owned.payment_method?.toLowerCase().startsWith("cod") ? "cod" : "razorpay";
    if (storedMethod !== data.method) throw new Error("Payment method does not match this order");

    if (data.method === "razorpay") {
      if (!data.razorpayOrderId || !data.razorpayPaymentId || !data.razorpaySignature) {
        throw new Error("Missing Razorpay verification details");
      }
      // Replay of an already-settled verification: return the stored state.
      if (owned.payment_status === "paid" && owned.transaction_id === data.razorpayPaymentId) {
        return {
          id: owned.id as string,
          status: owned.status as string,
          payment_status: owned.payment_status as string,
          transaction_id: owned.transaction_id as string,
        };
      }
      if (
        !(await verifyRazorpaySignature(
          data.razorpayOrderId,
          data.razorpayPaymentId,
          data.razorpaySignature,
        ))
      ) {
        throw new Error("Invalid Razorpay payment signature");
      }
      const expectedAmount = Math.round(Number(owned.total) * 100);
      let payment = await fetchRazorpayPayment(data.razorpayPaymentId);
      let razorpayOrder = await fetchRazorpayOrder(data.razorpayOrderId);
      if (
        payment.order_id !== data.razorpayOrderId ||
        razorpayOrder.id !== data.razorpayOrderId ||
        razorpayOrder.receipt !== owned.id ||
        payment.amount !== expectedAmount ||
        razorpayOrder.amount !== expectedAmount ||
        payment.currency !== "INR" ||
        razorpayOrder.currency !== "INR"
      ) {
        throw new Error("Razorpay payment does not match this order");
      }
      if (payment.status === "authorized") {
        payment = await captureRazorpayPayment(data.razorpayPaymentId, expectedAmount);
        // Read the gateway order again after capture before trusting settlement.
        razorpayOrder = await fetchRazorpayOrder(data.razorpayOrderId);
      }
      if (
        razorpayOrder.amount_paid !== expectedAmount ||
        payment.status !== "captured"
      ) {
        throw new Error("Razorpay payment has not been captured");
      }
      // Claim only after gateway identity, amount, currency and capture are
      // verified; invalid attempts must not reserve a payment ID.
      const claim = await claimCapture({
        orderId: owned.id as string,
        paymentId: data.razorpayPaymentId,
        razorpayOrderId: data.razorpayOrderId,
        amountPaise: expectedAmount,
        status: payment.status,
        source: "checkout",
      });
      if (claim.duplicate && claim.conflictOrderId && claim.conflictOrderId !== owned.id) {
        throw new Error("This payment belongs to a different order");
      }
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { ensureInvoiceNumber } = await import("@/lib/invoice-utils.server");

    // Ensure we have an invoice number for the confirmed order
    try {
      await ensureInvoiceNumber(data.orderId);
    } catch (e) {
      console.warn(`[OrderConfirm] Non-critical error generating invoice number for ${data.orderId}:`, e);
    }

    const patch =
      data.method === "cod"
        ? { status: "confirmed", payment_status: "pending", transaction_id: null }
        : {
            status: "confirmed",
            payment_status: "paid",
            transaction_id: data.razorpayPaymentId,
          };

    const { data: row, error } = await supabaseAdmin
      .from("orders")
      .update(patch as never)
      .eq("id", data.orderId)
      .eq("user_id", context.userId)
      .select("id, status, payment_status, transaction_id")
      .single();
    if (error) throw new Error(error.message);
    const confirmed = row as ConfirmedOrder;
    await recordPaymentEvent({
      orderId: data.orderId,
      event: data.method === "cod" ? "order.confirmed_cod" : "payment.captured",
      source: "checkout",
      paymentStatus: confirmed.payment_status,
      orderStatus: confirmed.status,
      transactionId: confirmed.transaction_id,
      amount: Number(owned.total ?? 0),
      reason: "Verified at checkout",
    });

    // Trigger automated invoice email delivery asynchronously
    try {
      console.log(`[OrderConfirm] Triggering automated invoice email for order ${data.orderId}`);
      // Implementation note: The client-side logic will generate the PDF and call
      // the sendOrderInvoiceEmail function after successful checkout.
    } catch (e) {
      console.error("[OrderConfirm] Failed to trigger invoice email logic", e);
    }

    return confirmed;
  });

export const recheckOrderPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(validateCreateRazorpay)
  .handler(async ({ data, context }): Promise<ReconcileResult> => {
    const { data: owned, error } = await context.supabase
      .from("orders")
      .select("id")
      .eq("id", data.orderId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!owned) throw new Error("Order not found");
    return reconcileOrderPayment(data.orderId);
  });
