/**
 * Server-side prepayment validation.
 *
 * Runs immediately before a Razorpay order is created. It rebuilds the
 * subtotal, discount, delivery fee, platform fee, taxes and final total from
 * the live catalog (never from client input), compares that against what is
 * stored on the order, repairs the stored totals when they drift, and returns
 * clear, user-readable error messages when the order cannot be paid.
 *
 * Duplicate-order safety: this function never creates a gateway order. It only
 * returns the authoritative `amountPaise`, which the caller feeds into the
 * idempotent `getOrCreateRazorpayOrder(orderId, amountPaise)` — so a retry with
 * the same validated amount always reuses the existing Razorpay order.
 */
import { computeOrderAmountAudit } from "@/lib/order-reprice.server";
import { amountAuditMetadata, type AmountAudit } from "@/lib/order-amount";
import { paymentLog, recordPaymentEvent } from "@/lib/payment-audit.server";
import { razorpayAmountPaise } from "@/lib/order-confirm.server";

export type PrepaymentErrorCode =
  | "ALREADY_PAID"
  | "EMPTY_ORDER"
  | "ITEM_UNAVAILABLE"
  | "INVALID_AMOUNT";

export class PrepaymentValidationError extends Error {
  code: PrepaymentErrorCode;
  constructor(code: PrepaymentErrorCode, message: string) {
    super(`${code}: ${message}`);
    this.name = "PrepaymentValidationError";
    this.code = code;
  }
}

export type PrepaymentValidation = {
  orderId: string;
  amountPaise: number;
  totals: AmountAudit["totals"];
  storedTotal: number;
  /** true when the stored totals drifted and were rewritten to the recomputed values */
  repaired: boolean;
  lines: AmountAudit["lines"];
};

/**
 * Recalculates and validates an order's payable amount.
 * Throws `PrepaymentValidationError` with a clear message when payment must not proceed.
 */
export async function validateOrderBeforePayment(
  orderId: string,
): Promise<PrepaymentValidation> {
  const { audit, items, storedTotal, paymentStatus } = await computeOrderAmountAudit(orderId);

  if (paymentStatus === "paid") {
    throw new PrepaymentValidationError(
      "ALREADY_PAID",
      "This order has already been paid. Refresh the page to see its receipt.",
    );
  }
  if (items.length === 0 || audit.lines.length === 0) {
    throw new PrepaymentValidationError(
      "EMPTY_ORDER",
      "This order has no items left to pay for. Please add items to your basket and try again.",
    );
  }

  // Availability check: an item de-listed after the order draft was created
  // must block payment rather than silently charge for it.
  const slugs = Array.from(
    new Set(items.map((i) => i.product_slug).filter((s): s is string => !!s)),
  );
  if (slugs.length > 0) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await supabaseAdmin
      .from("products")
      .select("slug, name, is_active")
      .in("slug", slugs);
    const active = new Map(
      (rows ?? []).map((r) => [
        (r as { slug: string }).slug,
        r as { slug: string; name: string | null; is_active: boolean | null },
      ]),
    );
    const unavailable = slugs.filter((s) => {
      const row = active.get(s);
      return !row || row.is_active === false;
    });
    if (unavailable.length > 0) {
      const names = unavailable
        .map((s) => active.get(s)?.name ?? items.find((i) => i.product_slug === s)?.product_name ?? s)
        .join(", ");
      throw new PrepaymentValidationError(
        "ITEM_UNAVAILABLE",
        `${names} ${unavailable.length > 1 ? "are" : "is"} no longer available. Please remove ${unavailable.length > 1 ? "them" : "it"} from your basket and try again.`,
      );
    }
  }

  let amountPaise: number;
  try {
    amountPaise = razorpayAmountPaise(audit.totals.total);
  } catch (e) {
    throw new PrepaymentValidationError(
      "INVALID_AMOUNT",
      e instanceof Error ? e.message.replace(/^INVALID_AMOUNT:\s*/, "") : "Invalid payable total.",
    );
  }

  // Repair drifted stored totals so the DB, the invoice and the gateway agree.
  const t = audit.totals;
  const repaired = Math.round(storedTotal * 100) !== amountPaise;
  if (repaired) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("orders")
      .update({
        subtotal: t.subtotal,
        delivery_fee: t.delivery,
        platform_fee: t.platformFee,
        taxes: t.taxes,
        discount: t.discount,
        total: t.total,
      } as never)
      .eq("id", orderId)
      .neq("payment_status", "paid");
    if (error) throw new Error(error.message);
  }

  const metadata = {
    ...amountAuditMetadata(audit),
    stored_total: storedTotal,
    validated_paise: amountPaise,
    repaired,
  };
  paymentLog("prepayment.validated", { order_id: orderId, ...metadata });
  if (repaired) {
    await recordPaymentEvent({
      orderId,
      event: "prepayment.totals_repaired",
      source: "checkout",
      amount: t.total,
      reason: `Recalculated before payment: ₹${storedTotal} → ₹${t.total}`,
      metadata,
    });
  }

  return {
    orderId,
    amountPaise,
    totals: t,
    storedTotal,
    repaired,
    lines: audit.lines,
  };
}
