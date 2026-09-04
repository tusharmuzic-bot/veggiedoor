/**
 * Admin-side payment recovery.
 *
 * Two jobs:
 *  1. Repair orders that were persisted with a zero total (a failed checkout
 *     that never reached the gateway) by recomputing the amount from the
 *     stored line items with the shared pricing rules.
 *  2. Re-open the payment for a failed / unpaid order by creating a Razorpay
 *     payment link for the stored order details, and settle the order once
 *     that link is paid — even if the webhook never arrived.
 */
import { computeTotals } from "@/lib/pricing";
import { loadPricingSettings, resolveCouponDiscount } from "@/lib/pricing-settings.server";
import { settlementForPayment } from "@/lib/razorpay-settlement";
import { paymentLog, recordPaymentEvent } from "@/lib/payment-audit.server";

export type RetryOutcome = {
  ok: boolean;
  reason: string;
  paid: boolean;
  amount: number;
  status: string;
  payment_status: string | null;
  transaction_id: string | null;
  link_url: string | null;
  link_status: string | null;
  repaired_total: boolean;
};

type OrderRow = {
  id: string;
  total: number | null;
  subtotal: number | null;
  delivery_fee: number | null;
  platform_fee: number | null;
  taxes: number | null;
  discount: number | null;
  coupon_code: string | null;
  status: string;
  payment_status: string | null;
  payment_method: string | null;
  transaction_id: string | null;
  order_number: string | null;
  address_snapshot: Record<string, unknown> | null;
};

async function credentials() {
  const { requireRazorpayApiKeys } = await import("@/lib/razorpay-credentials.server");
  const { keyId, keySecret } = await requireRazorpayApiKeys();
  return { auth: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}` };
}

async function rzp<T>(path: string, init?: RequestInit): Promise<T> {
  const { auth } = await credentials();
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    ...init,
    headers: { Authorization: auth, "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const text = await res.text();
  if (!res.ok) {
    let description = "";
    try {
      description =
        (JSON.parse(text) as { error?: { description?: string } }).error?.description ?? "";
    } catch {
      description = "";
    }
    throw new Error(description || `Razorpay request failed (${res.status})`);
  }
  return JSON.parse(text) as T;
}

/** Recomputes total from persisted line items when the order was saved at ₹0. */
async function repairZeroTotal(order: OrderRow): Promise<{ total: number; repaired: boolean }> {
  const current = Number(order.total ?? 0);
  if (current > 0) return { total: current, repaired: false };

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: items } = await supabaseAdmin
    .from("order_items")
    .select("line_total, unit_price, quantity")
    .eq("order_id", order.id);

  const subtotal = (items ?? []).reduce((sum, i) => {
    const line = Number(i.line_total ?? 0);
    return sum + (line > 0 ? line : Number(i.unit_price ?? 0) * Number(i.quantity ?? 0));
  }, 0);
  if (subtotal <= 0) return { total: 0, repaired: false };

  const roundedSubtotal = Math.round(subtotal * 100) / 100;
  const settings = await loadPricingSettings();
  const { discount } = await resolveCouponDiscount(order.coupon_code, roundedSubtotal);
  const totals = computeTotals(roundedSubtotal, discount, settings);
  await supabaseAdmin
    .from("orders")
    .update({
      subtotal: totals.subtotal,
      delivery_fee: totals.delivery,
      platform_fee: totals.platformFee,
      taxes: totals.taxes,
      discount: totals.discount,
      total: totals.total,
    } as never)
    .eq("id", order.id);

  await recordPaymentEvent({
    orderId: order.id,
    event: "order.total_repaired",
    source: "system",
    amount: totals.total,
    reason: "Recomputed from stored line items",
    orderStatus: order.status,
    paymentStatus: order.payment_status,
  });
  return { total: totals.total, repaired: true };
}

type LinkResponse = {
  id: string;
  short_url?: string;
  status?: string;
  payments?: Array<{ payment_id?: string; status?: string }> | null;
};

/** Adopts a paid retry link: verifies amount + settles the order. */
async function settleFromPayment(
  order: OrderRow,
  paymentId: string,
  expectedPaise: number,
): Promise<RetryOutcome | null> {
  const { fetchRazorpayPayment } = await import("@/lib/order-confirm.server");
  const { claimCapture } = await import("@/lib/payment-idempotency.server");
  const payment = await fetchRazorpayPayment(paymentId);
  if (payment.currency !== "INR" || payment.amount !== expectedPaise) return null;
  const patch = settlementForPayment(payment.status, payment.id);
  if (!patch || patch.payment_status !== "paid") return null;

  await claimCapture({
    orderId: order.id,
    paymentId: payment.id,
    amountPaise: expectedPaise,
    status: payment.status,
    source: "reconciliation",
  });

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin
    .from("orders")
    .update(patch as never)
    .eq("id", order.id);
  await recordPaymentEvent({
    orderId: order.id,
    event: "payment.captured",
    source: "reconciliation",
    transactionId: patch.transaction_id,
    amount: expectedPaise / 100,
    orderStatus: patch.status,
    paymentStatus: patch.payment_status,
    reason: "Settled from admin retry link",
  });
  return {
    ok: true,
    reason: "Payment received — order marked as paid",
    paid: true,
    amount: expectedPaise / 100,
    status: patch.status,
    payment_status: patch.payment_status,
    transaction_id: patch.transaction_id,
    link_url: null,
    link_status: "paid",
    repaired_total: false,
  };
}

/**
 * Checks every retry link recorded for an order and settles the order when the
 * gateway shows a successful payment. Safe to call repeatedly.
 */
export async function syncRetryLinks(
  orderId: string,
): Promise<{ paid: boolean; transaction_id: string | null }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: order } = await supabaseAdmin
    .from("orders")
    .select(
      "id, total, subtotal, delivery_fee, platform_fee, taxes, discount, coupon_code, status, payment_status, payment_method, transaction_id, order_number, address_snapshot",
    )
    .eq("id", orderId)
    .maybeSingle();
  if (!order) return { paid: false, transaction_id: null };
  const row = order as unknown as OrderRow;
  const { data: links } = await supabaseAdmin
    .from("payment_retry_links")
    .select("id, razorpay_link_id, amount_paise, status")
    .eq("order_id", orderId)
    .neq("status", "paid");

  for (const link of links ?? []) {
    let remote: LinkResponse;
    try {
      remote = await rzp<LinkResponse>(`/payment_links/${link.razorpay_link_id}`);
    } catch (e) {
      paymentLog("retry_link.lookup_failed", { order_id: orderId, error: String(e) });
      continue;
    }
    const paidPayment = (remote.payments ?? []).find(
      (p) => p.status === "captured" || p.status === "authorized",
    );
    await supabaseAdmin
      .from("payment_retry_links")
      .update({
        status: remote.status ?? link.status,
        razorpay_payment_id: paidPayment?.payment_id ?? null,
      } as never)
      .eq("id", link.id);
    if (paidPayment?.payment_id && row.payment_status !== "paid") {
      const settled = await settleFromPayment(
        row,
        paidPayment.payment_id,
        Number(link.amount_paise),
      );
      if (settled) return { paid: true, transaction_id: settled.transaction_id };
    }
  }
  return { paid: row.payment_status === "paid", transaction_id: row.transaction_id };
}

/**
 * Admin retry: repairs a ₹0 total, reconciles against the gateway first, and
 * only creates a new payment link when the order is genuinely still unpaid.
 * Reuses an open link instead of issuing a second one.
 */
export async function retryOrderPayment(orderId: string, actorId: string): Promise<RetryOutcome> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("orders")
    .select(
      "id, total, subtotal, delivery_fee, platform_fee, taxes, discount, coupon_code, status, payment_status, payment_method, transaction_id, order_number, address_snapshot",
    )
    .eq("id", orderId)
    .maybeSingle();
  if (!data) {
    return {
      ok: false,
      reason: "Order not found",
      paid: false,
      amount: 0,
      status: "",
      payment_status: null,
      transaction_id: null,
      link_url: null,
      link_status: null,
      repaired_total: false,
    };
  }
  const order = data as unknown as OrderRow;
  const base = {
    status: order.status,
    payment_status: order.payment_status,
    transaction_id: order.transaction_id,
  };

  if (
    String(order.payment_method ?? "")
      .toLowerCase()
      .startsWith("cod")
  ) {
    return {
      ok: false,
      reason: "Cash-on-delivery orders have no gateway payment to retry",
      paid: false,
      amount: Number(order.total ?? 0),
      ...base,
      link_url: null,
      link_status: null,
      repaired_total: false,
    };
  }
  if (order.payment_status === "paid") {
    return {
      ok: true,
      reason: "Order is already paid",
      paid: true,
      amount: Number(order.total ?? 0),
      ...base,
      link_url: null,
      link_status: null,
      repaired_total: false,
    };
  }

  // 1. Repair a zero total so the gateway amount is valid.
  const { total, repaired } = await repairZeroTotal(order);
  if (total <= 0) {
    return {
      ok: false,
      reason: "This order has no priced items — it cannot be charged",
      paid: false,
      amount: 0,
      ...base,
      link_url: null,
      link_status: null,
      repaired_total: repaired,
    };
  }
  const amountPaise = Math.round(total * 100);

  // 2. Gateway-of-record check before charging again.
  const { reconcileOrderPayment } = await import("@/lib/payment-reconcile.server");
  const reconciled = await reconcileOrderPayment(orderId);
  if (reconciled.payment_status === "paid") {
    return {
      ok: true,
      reason: "Payment already succeeded at the gateway — order updated",
      paid: true,
      amount: total,
      status: reconciled.status,
      payment_status: reconciled.payment_status,
      transaction_id: reconciled.transaction_id,
      link_url: null,
      link_status: "paid",
      repaired_total: repaired,
    };
  }
  const synced = await syncRetryLinks(orderId);
  if (synced.paid) {
    return {
      ok: true,
      reason: "An earlier retry link was paid — order updated",
      paid: true,
      amount: total,
      status: "confirmed",
      payment_status: "paid",
      transaction_id: synced.transaction_id,
      link_url: null,
      link_status: "paid",
      repaired_total: repaired,
    };
  }

  // 3. Reuse an open link for the same amount, else create one.
  const { data: open } = await supabaseAdmin
    .from("payment_retry_links")
    .select("short_url, status, amount_paise")
    .eq("order_id", orderId)
    .eq("amount_paise", amountPaise)
    .in("status", ["created", "issued", "partially_paid"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (open?.short_url) {
    return {
      ok: true,
      reason: "Reusing the open payment link for this order",
      paid: false,
      amount: total,
      ...base,
      link_url: open.short_url as string,
      link_status: (open.status as string) ?? "created",
      repaired_total: repaired,
    };
  }

  const snap = (order.address_snapshot ?? {}) as Record<string, unknown>;
  const contact = typeof snap.phone === "string" ? snap.phone : undefined;
  const name = typeof snap.name === "string" ? snap.name : undefined;
  let created: LinkResponse;
  try {
    created = await rzp<LinkResponse>("/payment_links", {
      method: "POST",
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        accept_partial: false,
        description: `VeggieDoor order ${order.order_number ?? orderId.slice(0, 8)}`,
        reference_id: `retry-${orderId}-${amountPaise}`,
        customer: { name, contact: contact ? `+91${contact}`.replace("+91+91", "+91") : undefined },
        notify: { sms: false, email: false },
        reminder_enable: false,
        notes: { order_id: orderId },
      }),
    });
  } catch (e) {
    return {
      ok: false,
      reason: e instanceof Error ? e.message : "Could not create a payment link",
      paid: false,
      amount: total,
      ...base,
      link_url: null,
      link_status: null,
      repaired_total: repaired,
    };
  }

  await supabaseAdmin.from("payment_retry_links").insert({
    order_id: orderId,
    razorpay_link_id: created.id,
    short_url: created.short_url ?? null,
    amount_paise: amountPaise,
    status: created.status ?? "created",
    created_by: actorId,
  } as never);
  await recordPaymentEvent({
    orderId,
    event: "payment.retry_link_created",
    source: "system",
    amount: total,
    reason: "Admin re-opened checkout for this order",
    orderStatus: order.status,
    paymentStatus: order.payment_status,
    metadata: { link_id: created.id },
  });

  return {
    ok: true,
    reason: "Payment link created — share it with the customer to complete payment",
    paid: false,
    amount: total,
    ...base,
    link_url: created.short_url ?? null,
    link_status: created.status ?? "created",
    repaired_total: repaired,
  };
}
