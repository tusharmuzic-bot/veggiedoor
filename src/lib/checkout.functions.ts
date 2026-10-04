// Server-authoritative recompute of checkout totals so the amount the
// user sees on the basket / checkout screen matches what gets persisted.
// Prices come from the products table (never the client), and the
// coupon + fee + tax math runs through the shared pricing module.
import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  computeTotals,
  pricingSettingsFromRow,
  DEFAULT_PRICING_SETTINGS,
  type AppliedDiscount,
  type OrderTotals,
} from "@/lib/pricing";
import { computePriceForGrams, pricingSpecFromDbRow } from "@/lib/price-for-grams";
import { findCoveringZone } from "@/lib/coverage";
import type { DeliveryZone } from "@/lib/delivery-zones";
import { DELIVERY_ZONE_COLUMNS } from "@/lib/delivery-zones";

type LineInput = { slug: string; weightGrams: number; qty: number };
type Input = {
  items: LineInput[];
  couponCode: string | null;
  express: boolean;
  deliveryAddress?: { pincode: string; latitude?: number | null; longitude?: number | null };
};

export type ServerTotals = OrderTotals & {
  itemBreakdown: Array<{
    slug: string;
    unitPrice: number;
    lineTotal: number;
    weightGrams: number;
    qty: number;
    pricingMode: string;
  }>;
  couponRejected: boolean;
  couponMessage: string | null;
  couponLabel: string | null;
};

function makeClient() {
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
          h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

function validate(input: unknown): Input {
  if (!input || typeof input !== "object") throw new Error("Invalid input");
  const raw = input as { items?: unknown; couponCode?: unknown; express?: unknown; deliveryAddress?: unknown };
  if (!Array.isArray(raw.items)) throw new Error("items must be an array");
  const items: LineInput[] = raw.items.map((r, i) => {
    if (!r || typeof r !== "object") throw new Error(`items[${i}] invalid`);
    const it = r as Record<string, unknown>;
    const slug = typeof it.slug === "string" ? it.slug : "";
    const weightGrams = Number(it.weightGrams);
    const qty = Number(it.qty);
    if (!slug) throw new Error(`items[${i}].slug required`);
    if (!Number.isFinite(weightGrams) || weightGrams <= 0)
      throw new Error(`items[${i}].weightGrams invalid`);
    if (!Number.isFinite(qty) || qty <= 0) throw new Error(`items[${i}].qty invalid`);
    return { slug, weightGrams: Math.round(weightGrams), qty: Math.round(qty) };
  });
  const couponCode = typeof raw.couponCode === "string" ? raw.couponCode : null;
  let deliveryAddress: Input["deliveryAddress"];
  if (raw.deliveryAddress != null) {
    if (typeof raw.deliveryAddress !== "object") throw new Error("deliveryAddress invalid");
    const address = raw.deliveryAddress as Record<string, unknown>;
    const pincode = typeof address.pincode === "string" ? address.pincode.trim() : "";
    const latitude = address.latitude == null ? null : Number(address.latitude);
    const longitude = address.longitude == null ? null : Number(address.longitude);
    if (!/^\d{6}$/.test(pincode)) throw new Error("Delivery PIN code is invalid");
    if (latitude != null && (!Number.isFinite(latitude) || Math.abs(latitude) > 90)) throw new Error("Delivery latitude is invalid");
    if (longitude != null && (!Number.isFinite(longitude) || Math.abs(longitude) > 180)) throw new Error("Delivery longitude is invalid");
    deliveryAddress = { pincode, latitude, longitude };
  }
  return { items, couponCode, express: raw.express === true, deliveryAddress };
}

export const computeOrderTotals = createServerFn({ method: "POST" })
  .inputValidator(validate)
  .handler(async ({ data }): Promise<ServerTotals> => {
    const supabase = makeClient();
    let matchedZone: DeliveryZone | null = null;
    if (data.deliveryAddress) {
      const { data: zoneRows, error: zoneError } = await supabase
        .from("delivery_zones")
        .select(DELIVERY_ZONE_COLUMNS)
        .eq("is_serviceable", true);
      if (zoneError) throw new Error("Delivery coverage could not be checked right now");
      const coverage = findCoveringZone(
        zoneRows as DeliveryZone[],
        data.deliveryAddress.latitude,
        data.deliveryAddress.longitude,
        data.deliveryAddress.pincode,
      );
      if (!coverage.covered) throw new Error("This address is outside our delivery area");
      matchedZone = coverage.zone;
    }
    const { data: settingsRow } = await supabase
      .from("pricing_settings")
      .select("*")
      .limit(1)
      .maybeSingle();
    const baseSettings = settingsRow ? pricingSettingsFromRow(settingsRow) : DEFAULT_PRICING_SETTINGS;
    const settings = matchedZone
      ? {
          ...baseSettings,
          deliveryFee: matchedZone.delivery_fee_override ?? baseSettings.deliveryFee,
          expressDeliveryFee: matchedZone.express_delivery_fee_override ?? baseSettings.expressDeliveryFee,
          freeDeliveryThreshold: matchedZone.free_delivery_threshold_override ?? baseSettings.freeDeliveryThreshold,
        }
      : baseSettings;

    if (data.items.length === 0) {
      return {
        ...computeTotals(0, null, settings, { express: data.express }),
        itemBreakdown: [],
        couponRejected: false,
        couponMessage: null,
        couponLabel: null,
      };
    }

    const slugs = Array.from(new Set(data.items.map((i) => i.slug)));
    const { data: rows, error } = await supabase
      .from("products")
      .select(
        "slug, price_per_unit, discount_price, base_weight_grams, is_active, pricing_mode, price_per_kg, price_per_gram, price_per_unit_each, weight_variants",
      )
      .in("slug", slugs);
    if (error) throw new Error(error.message);
    const bySlug = new Map((rows ?? []).map((r) => [r.slug, r]));

    let subtotal = 0;
    const itemBreakdown: ServerTotals["itemBreakdown"] = [];
    for (const i of data.items) {
      const p = bySlug.get(i.slug);
      if (!p || p.is_active === false) throw new Error(`Product "${i.slug}" is not available`);
      const spec = pricingSpecFromDbRow(p as unknown as Record<string, unknown>);
      const unitPrice = computePriceForGrams(spec, i.weightGrams);
      const lineTotal = Math.round(unitPrice * i.qty * 100) / 100;
      subtotal += lineTotal;
      itemBreakdown.push({
        slug: i.slug,
        unitPrice,
        lineTotal,
        weightGrams: i.weightGrams,
        qty: i.qty,
        pricingMode: spec.pricingMode,
      });
    }

    let discount: AppliedDiscount | null = null;
    let couponMessage: string | null = null;
    if (data.couponCode) {
      const { data: res, error: cErr } = await supabase.rpc("validate_coupon", {
        _code: data.couponCode.trim().toUpperCase(),
        _subtotal: subtotal,
        _eligible_subtotal: subtotal,
      });
      const r = (res ?? {}) as {
        valid?: boolean;
        code?: string;
        discount?: number;
        free_delivery?: boolean;
        label?: string;
        reason?: string;
      };
      if (cErr || !r.valid) {
        couponMessage = cErr
          ? "Coupon could not be checked right now."
          : (r.reason ?? "This coupon is not valid.");
      } else {
        discount = {
          code: r.code ?? data.couponCode.toUpperCase(),
          amount: Number(r.discount ?? 0),
          freeDelivery: r.free_delivery === true,
          label: r.label ?? null,
        };
      }
    }

    if (matchedZone && subtotal < matchedZone.minimum_order_value) {
      throw new Error(`The minimum product total for this delivery area is ₹${matchedZone.minimum_order_value}`);
    }
    const computed = computeTotals(subtotal, discount, settings, { express: data.express });
    const surcharge = matchedZone ? Math.max(0, Math.round(matchedZone.surcharge)) : 0;
    const totals = surcharge > 0
      ? { ...computed, delivery: computed.delivery + surcharge, total: computed.total + surcharge }
      : computed;
    return {
      ...totals,
      itemBreakdown,
      couponRejected: !!data.couponCode && !discount,
      couponMessage,
      couponLabel: discount?.label ?? null,
    };
  });
