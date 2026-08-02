/**
 * Generic, multi-provider payment credential store.
 *
 * All providers live in the private `site_settings` row `payment_providers`
 * (is_public = false), shaped as:
 *   { active: "razorpay", providers: { razorpay: { key_id: "…" }, phonepe: {…} } }
 *
 * Razorpay values additionally fall back to the legacy `razorpay_credentials`
 * row and then to environment secrets, so nothing breaks on upgrade.
 * Values are only ever read server-side via the service-role client.
 */
import { PAYMENT_PROVIDERS, getProviderSpec, type PaymentProvidersStatus, type ProviderStatus } from "@/lib/payment-providers";

export const PROVIDERS_SETTINGS_KEY = "payment_providers";

export type ProviderValues = Record<string, string>;
export type ProvidersStore = { active: string; providers: Record<string, ProviderValues> };

const EMPTY: ProvidersStore = { active: "razorpay", providers: {} };

export async function loadProvidersStore(): Promise<ProvidersStore> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", PROVIDERS_SETTINGS_KEY)
      .maybeSingle();
    const raw = (data?.value ?? {}) as Partial<ProvidersStore>;
    return {
      active: typeof raw.active === "string" && getProviderSpec(raw.active) ? raw.active : EMPTY.active,
      providers: (raw.providers ?? {}) as Record<string, ProviderValues>,
    };
  } catch {
    return { ...EMPTY };
  }
}

async function persist(store: ProvidersStore): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin
    .from("site_settings")
    .upsert({ key: PROVIDERS_SETTINGS_KEY, value: store as never, is_public: false } as never, { onConflict: "key" });
}

/** Values saved in the CMS for one provider (no env fallback). */
export async function getProviderValues(providerId: string): Promise<ProviderValues> {
  const store = await loadProvidersStore();
  return store.providers[providerId] ?? {};
}

/**
 * Saves credentials for a provider. Blank fields keep the current value;
 * the literal "__clear__" removes a field. Unknown fields are ignored.
 */
export async function saveProviderValues(providerId: string, input: ProviderValues): Promise<string[]> {
  const spec = getProviderSpec(providerId);
  if (!spec) throw new Error(`Unknown payment provider: ${providerId}`);
  const store = await loadProvidersStore();
  const current = { ...(store.providers[providerId] ?? {}) };
  const changed: string[] = [];
  for (const field of spec.fields) {
    const raw = input[field.key];
    if (typeof raw !== "string") continue;
    const value = raw.trim();
    if (!value) continue;
    if (value === "__clear__") {
      if (current[field.key]) changed.push(`${field.key}:cleared`);
      delete current[field.key];
    } else {
      current[field.key] = value;
      changed.push(`${field.key}:updated`);
    }
  }
  store.providers[providerId] = current;
  await persist(store);
  return changed;
}

export async function setActiveProvider(providerId: string): Promise<string> {
  const spec = getProviderSpec(providerId);
  if (!spec) throw new Error(`Unknown payment provider: ${providerId}`);
  if (!spec.live) throw new Error(`${spec.name} is not wired into checkout yet — credentials can be stored, but it cannot be made active.`);
  const store = await loadProvidersStore();
  store.active = providerId;
  await persist(store);
  return providerId;
}

function mask(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.length <= 10 ? `${value.slice(0, 3)}…` : `${value.slice(0, 6)}…${value.slice(-3)}`;
}

/** Masked, never-secret view of every provider for the admin UI. */
export async function getProvidersStatus(): Promise<PaymentProvidersStatus> {
  const store = await loadProvidersStore();
  const { getRazorpayCredentials } = await import("@/lib/razorpay-credentials.server");
  const rzp = await getRazorpayCredentials();
  const rzpResolved: Record<string, { value: string | null; source: "cms" | "env" | "none" }> = {
    key_id: { value: rzp.keyId, source: rzp.source.keyId },
    key_secret: { value: rzp.keySecret, source: rzp.source.keySecret },
    webhook_secret: { value: rzp.webhookSecret, source: rzp.source.webhookSecret },
  };

  const providers: ProviderStatus[] = PAYMENT_PROVIDERS.map((spec) => {
    const saved = store.providers[spec.id] ?? {};
    const fields = spec.fields.map((f) => {
      const resolved = spec.id === "razorpay" ? rzpResolved[f.key] : undefined;
      const value = resolved ? resolved.value : (saved[f.key] ?? null);
      const source: "cms" | "env" | "none" = resolved ? resolved.source : value ? "cms" : "none";
      return { key: f.key, configured: !!value, masked: mask(value), source };
    });
    const requiredKeys = spec.fields.filter((f) => f.required).map((f) => f.key);
    const configured = requiredKeys.every((k) => fields.find((f) => f.key === k)?.configured);
    return { id: spec.id, configured, active: store.active === spec.id, fields };
  });

  return { active: store.active, providers };
}