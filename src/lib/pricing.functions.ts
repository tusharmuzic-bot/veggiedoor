// Public server functions that expose the admin-controlled pricing settings
// and the authoritative coupon validation to the cart / checkout UI.
// The browser never decides fees or discounts — it only renders what these
// return, and the order total is recomputed again before payment.
import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  DEFAULT_PRICING_SETTINGS,
  pricingSettingsFromRow,
  type AppliedDiscount,
  type PricingSettings,
} from "@/lib/pricing";

function publicClient() {
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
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

export const getPricingSettings = createServerFn({ method: "GET" }).handler(
  async (): Promise<PricingSettings> => {
    try {
      const { data } = await publicClient()
        .from("pricing_settings")
        .select("*")
        .limit(1)
        .maybeSingle();
      return pricingSettingsFromRow(data);
    } catch {
      return DEFAULT_PRICING_SETTINGS;
    }
  },
);

export type CouponCheck = {
  ok: boolean;
  discount: AppliedDiscount | null;
  message: string | null;
};

export const checkCoupon = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const raw = (input ?? {}) as { code?: unknown; subtotal?: unknown; userId?: unknown };
    const code = typeof raw.code === "string" ? raw.code.trim().toUpperCase() : "";
    const subtotal = Number(raw.subtotal);
    if (!code) throw new Error("Enter a coupon code.");
    return {
      code,
      subtotal: Number.isFinite(subtotal) ? Math.max(0, subtotal) : 0,
      userId: typeof raw.userId === "string" && raw.userId ? raw.userId : null,
    };
  })
  .handler(async ({ data }): Promise<CouponCheck> => {
    const { data: res, error } = await publicClient().rpc("validate_coupon", {
      _code: data.code,
      _subtotal: data.subtotal,
      _user_id: data.userId ?? undefined,
      _eligible_subtotal: data.subtotal,
    });
    if (error) return { ok: false, discount: null, message: "Coupon could not be checked." };
    const r = (res ?? {}) as {
      valid?: boolean;
      code?: string;
      discount?: number;
      free_delivery?: boolean;
      label?: string;
      reason?: string;
    };
    if (!r.valid)
      return { ok: false, discount: null, message: r.reason ?? "This coupon is not valid." };
    return {
      ok: true,
      discount: {
        code: r.code ?? data.code,
        amount: Number(r.discount ?? 0),
        freeDelivery: r.free_delivery === true,
        label: r.label ?? null,
      },
      message: null,
    };
  });
