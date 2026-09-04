/**
 * Server-side order amount auditing + repair.
 *
 *  - `computeOrderAmountAudit` rebuilds the payable amount for an order from
 *    the catalog (per_kg / per_gram / per_unit / variants) so every payment
 *    attempt can log exactly how the Razorpay amount was derived.
 *  - `repriceOrder` writes that recomputation back to `order_items` and the
 *    order totals, so an admin can repair an unpaid draft without touching
 *    the database by hand.
 */
import { pricingSpecFromDbRow } from "@/lib/price-for-grams";
import { amountAuditMetadata, buildAmountAudit, type AmountAudit } from "@/lib/order-amount";
import { paymentLog, recordPaymentEvent } from "@/lib/payment-audit.server";
import { loadPricingSettings, resolveCouponDiscount } from "@/lib/pricing-settings.server";

export type RepriceResult = {
  ok: boolean;
  reason: string;
  changed: boolean;
  previousTotal: number;
  total: number;
  amountPaise: number;
  lines: AmountAudit["lines"];
};

type OrderItemRow = {
  id: string;
  product_slug: string | null;
  product_name: string | null;
  weight_grams: number | null;
  quantity: number | null;
  unit_price: number | null;
  line_total: number | null;
};

export async function computeOrderAmountAudit(orderId: string): Promise<{
  audit: AmountAudit;
  items: OrderItemRow[];
  couponCode: string | null;
  storedTotal: number;
  paymentStatus: string | null;
  paymentMethod: string | null;
}> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: order, error: orderErr } = await supabaseAdmin
    .from("orders")
    .select("id, total, coupon_code, payment_status, payment_method")
    .eq("id", orderId)
    .maybeSingle();
  if (orderErr) throw new Error(orderErr.message);
  if (!order) throw new Error("Order not found");

  const { data: itemRows, error: itemsErr } = await supabaseAdmin
    .from("order_items")
    .select("id, product_slug, product_name, weight_grams, quantity, unit_price, line_total")
    .eq("order_id", orderId);
  if (itemsErr) throw new Error(itemsErr.message);
  const items = (itemRows ?? []) as unknown as OrderItemRow[];

  const slugs = Array.from(
    new Set(items.map((i) => i.product_slug).filter((s): s is string => !!s)),
  );
  const { data: products } = slugs.length
    ? await supabaseAdmin
        .from("products")
        .select(
          "slug, price_per_unit, base_weight_grams, pricing_mode, price_per_kg, price_per_gram, price_per_unit_each, weight_variants",
        )
        .in("slug", slugs)
    : { data: [] as Array<Record<string, unknown>> };
  const bySlug = new Map(
    (products ?? []).map((p) => [(p as { slug: string }).slug, p as Record<string, unknown>]),
  );

  const settings = await loadPricingSettings();
  const lineInputs = items.map((i) => {
      const row = i.product_slug ? bySlug.get(i.product_slug) : undefined;
      const spec = row
        ? pricingSpecFromDbRow(row)
        : {
            // Product missing from the catalog — keep the stored unit price so
            // an archived item does not silently drop to ₹0.
            pricingMode: "per_unit" as const,
            pricePerUnit: Number(i.unit_price ?? 0),
          };
      return {
        slug: i.product_slug ?? i.product_name ?? "unknown",
        name: i.product_name,
        spec,
        weightGrams: Number(i.weight_grams ?? 1000),
        qty: Number(i.quantity ?? 1),
      };
  });
  const draftSubtotal = buildAmountAudit(lineInputs, null, settings).totals.subtotal;
  const { discount } = await resolveCouponDiscount(
    (order as { coupon_code: string | null }).coupon_code ?? null,
    draftSubtotal,
  );
  const audit = buildAmountAudit(lineInputs, discount, settings);

  return {
    audit,
    items,
    couponCode: (order as { coupon_code: string | null }).coupon_code ?? null,
    storedTotal: Number((order as { total: number | null }).total ?? 0),
    paymentStatus: (order as { payment_status: string | null }).payment_status ?? null,
    paymentMethod: (order as { payment_method: string | null }).payment_method ?? null,
  };
}

/** Logs (and audits) exactly how a Razorpay amount was derived for one attempt. */
export async function logRazorpayAmountComputation(
  orderId: string,
  chargedPaise: number,
): Promise<AmountAudit | null> {
  try {
    const { audit, storedTotal } = await computeOrderAmountAudit(orderId);
    const metadata = {
      ...amountAuditMetadata(audit),
      stored_total: storedTotal,
      charged_paise: chargedPaise,
      matches_stored_total: audit.amountPaise === chargedPaise,
    };
    paymentLog("razorpay.amount_computed", { order_id: orderId, ...metadata });
    await recordPaymentEvent({
      orderId,
      event: "razorpay.amount_computed",
      source: "checkout",
      amount: chargedPaise / 100,
      reason: `Charging ${chargedPaise / 100} INR (${audit.lines.length} line(s))`,
      metadata,
    });
    return audit;
  } catch (e) {
    paymentLog("razorpay.amount_audit_failed", { order_id: orderId, error: String(e) });
    return null;
  }
}

/** Admin repair: rewrite line prices + order totals from the live catalog. */
export async function repriceOrder(orderId: string, actorId: string): Promise<RepriceResult> {
  const { audit, items, storedTotal, paymentStatus } = await computeOrderAmountAudit(orderId);
  if (paymentStatus === "paid") {
    return {
      ok: false,
      reason: "This order is already paid — its prices are locked.",
      changed: false,
      previousTotal: storedTotal,
      total: storedTotal,
      amountPaise: Math.round(storedTotal * 100),
      lines: audit.lines,
    };
  }
  if (audit.lines.length === 0) {
    return {
      ok: false,
      reason: "This order has no line items to reprice.",
      changed: false,
      previousTotal: storedTotal,
      total: storedTotal,
      amountPaise: 0,
      lines: [],
    };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let changed = false;
  for (let idx = 0; idx < items.length; idx += 1) {
    const item = items[idx];
    const line = audit.lines[idx];
    if (!line) continue;
    if (
      Number(item.unit_price ?? 0) === line.unitPrice &&
      Number(item.line_total ?? 0) === line.lineTotal
    )
      continue;
    changed = true;
    const { error } = await supabaseAdmin
      .from("order_items")
      .update({ unit_price: line.unitPrice, line_total: line.lineTotal } as never)
      .eq("id", item.id);
    if (error) throw new Error(error.message);
  }

  const t = audit.totals;
  if (Math.round(storedTotal * 100) !== audit.amountPaise) changed = true;
  const { error: updErr } = await supabaseAdmin
    .from("orders")
    .update({
      subtotal: t.subtotal,
      delivery_fee: t.delivery,
      platform_fee: t.platformFee,
      taxes: t.taxes,
      discount: t.discount,
      total: t.total,
    } as never)
    .eq("id", orderId);
  if (updErr) throw new Error(updErr.message);

  const metadata = {
    ...amountAuditMetadata(audit),
    previous_total: storedTotal,
    actor_id: actorId,
  };
  paymentLog("order.repriced", { order_id: orderId, ...metadata });
  await recordPaymentEvent({
    orderId,
    event: "order.repriced",
    source: "system",
    amount: t.total,
    reason: changed
      ? `Recalculated from catalog: ₹${storedTotal} → ₹${t.total}`
      : "Recalculated — already matched the catalog",
    metadata,
  });

  return {
    ok: t.total > 0,
    reason:
      t.total <= 0
        ? "Recalculated, but the catalog prices these items at ₹0 — fix the product pricing first."
        : changed
          ? `Recalculated: total is now ₹${t.total} (was ₹${storedTotal}).`
          : `Already correct — total stays ₹${t.total}.`,
    changed,
    previousTotal: storedTotal,
    total: t.total,
    amountPaise: audit.amountPaise,
    lines: audit.lines,
  };
}
