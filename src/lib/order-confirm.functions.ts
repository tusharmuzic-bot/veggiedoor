import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { captureRazorpayPayment, createRazorpayPaymentOrder, fetchRazorpayOrder, fetchRazorpayPayment, validateConfirmOrder, validateCreateRazorpay, verifyRazorpaySignature } from "@/lib/order-confirm.server";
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
    const amountPaise = Math.round(Number(order.total) * 100);
    if (!Number.isSafeInteger(amountPaise) || amountPaise < 100) throw new Error("Invalid order total");
    return createRazorpayPaymentOrder(amountPaise, order.id);
  });

export const confirmOrderPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(validateConfirmOrder)
  .handler(async ({ data, context }): Promise<ConfirmedOrder> => {
    const { data: owned, error: ownErr } = await context.supabase
      .from("orders")
      .select("id, user_id, status, payment_status, payment_method, total")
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
      if (!verifyRazorpaySignature(data.razorpayOrderId, data.razorpayPaymentId, data.razorpaySignature)) {
        throw new Error("Invalid Razorpay payment signature");
      }
      const expectedAmount = Math.round(Number(owned.total) * 100);
      let payment = await fetchRazorpayPayment(data.razorpayPaymentId);
      if (payment.status === "authorized") {
        payment = await captureRazorpayPayment(data.razorpayPaymentId, expectedAmount);
      }
      const razorpayOrder = await fetchRazorpayOrder(data.razorpayOrderId);
      if (
        payment.order_id !== data.razorpayOrderId ||
        razorpayOrder.id !== data.razorpayOrderId ||
        razorpayOrder.receipt !== owned.id ||
        payment.amount !== expectedAmount ||
        razorpayOrder.amount !== expectedAmount ||
        razorpayOrder.amount_paid !== expectedAmount ||
        payment.currency !== "INR" ||
        razorpayOrder.currency !== "INR"
      ) {
        throw new Error("Razorpay payment does not match this order");
      }
      if (payment.status !== "captured") {
        throw new Error("Razorpay payment has not been captured");
      }
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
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
