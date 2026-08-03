// Telemetry for the checkout "basket total changed" banner. Called from
// the client whenever the server-authoritative recompute disagrees with
// the on-screen basket total, or a coupon gets rejected. Insert-only from
// authenticated users; admins read the rows from /admin/sync-health.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Item = { slug: string; qty: number; weightGrams: number; pricingMode?: string | null };
type Input = {
  kind: "price_changed" | "coupon_rejected";
  previousTotal: number;
  serverTotal: number;
  couponCode: string | null;
  items: Item[];
  userAgent?: string | null;
};

function validate(raw: unknown): Input {
  if (!raw || typeof raw !== "object") throw new Error("Invalid input");
  const r = raw as Record<string, unknown>;
  const kind = r.kind === "coupon_rejected" ? "coupon_rejected" : "price_changed";
  const previousTotal = Number(r.previousTotal);
  const serverTotal = Number(r.serverTotal);
  if (!Number.isFinite(previousTotal) || !Number.isFinite(serverTotal)) {
    throw new Error("totals must be numeric");
  }
  const items: Item[] = Array.isArray(r.items)
    ? (r.items as unknown[]).map((it) => {
        const o = (it ?? {}) as Record<string, unknown>;
        return {
          slug: String(o.slug ?? ""),
          qty: Number(o.qty ?? 0),
          weightGrams: Number(o.weightGrams ?? 0),
          pricingMode: typeof o.pricingMode === "string" ? o.pricingMode : null,
        };
      })
    : [];
  return {
    kind,
    previousTotal: Math.round(previousTotal * 100) / 100,
    serverTotal: Math.round(serverTotal * 100) / 100,
    couponCode: typeof r.couponCode === "string" ? r.couponCode : null,
    items,
    userAgent: typeof r.userAgent === "string" ? r.userAgent : null,
  };
}

export const logPricingMismatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(validate)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    console.info("[pricing-mismatch]", {
      userId,
      kind: data.kind,
      previousTotal: data.previousTotal,
      serverTotal: data.serverTotal,
      delta: Math.round((data.serverTotal - data.previousTotal) * 100) / 100,
      couponCode: data.couponCode,
      modes: data.items.map((i) => i.pricingMode).filter(Boolean),
    });
    const { error } = await supabase.from("pricing_mismatch_events" as never).insert({
      user_id: userId,
      kind: data.kind,
      previous_total: data.previousTotal,
      server_total: data.serverTotal,
      coupon_code: data.couponCode,
      items: data.items,
      user_agent: data.userAgent,
    } as never);
    if (error) {
      console.warn("[pricing-mismatch] insert failed", error.message);
      return { ok: false as const, error: error.message };
    }
    return { ok: true as const };
  });
