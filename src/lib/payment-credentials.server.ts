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
import {
  PAYMENT_PROVIDERS,
  getProviderSpec,
  type PaymentMode,
  type PaymentProvidersStatus,
  type ProviderStatus,
} from "@/lib/payment-providers";

export const PROVIDERS_SETTINGS_KEY = "payment_providers";

export type ProviderValues = Record<string, string>;
/** Credentials are stored per mode so test and live keys never overwrite each other. */
export type ProviderEntry = { mode: PaymentMode; modes: Record<PaymentMode, ProviderValues> };
export type ProvidersStore = { active: string; providers: Record<string, ProviderEntry> };

const EMPTY: ProvidersStore = { active: "razorpay", providers: {} };

function emptyEntry(mode: PaymentMode = "test"): ProviderEntry {
  return { mode, modes: { test: {}, live: {} } };
}

/**
 * Accepts both the current per-mode shape and the legacy flat shape
 * ({ key_id: "…" }), migrating the latter into the mode it belongs to.
 */
function normalizeEntry(providerId: string, raw: unknown): ProviderEntry {
  const obj = (raw ?? {}) as Record<string, unknown>;
  const nested = obj.modes as Record<string, unknown> | undefined;
  if (nested && typeof nested === "object") {
    const mode: PaymentMode = obj.mode === "live" ? "live" : "test";
    return {
      mode,
      modes: {
        test: (nested.test ?? {}) as ProviderValues,
        live: (nested.live ?? {}) as ProviderValues,
      },
    };
  }
  const flat: ProviderValues = {};
  for (const [k, v] of Object.entries(obj)) if (typeof v === "string") flat[k] = v;
  const detected: PaymentMode =
    providerId === "razorpay" &&
    typeof flat.key_id === "string" &&
    flat.key_id.startsWith("rzp_live_")
      ? "live"
      : "test";
  const entry = emptyEntry(detected);
  entry.modes[detected] = flat;
  return entry;
}

export async function loadProvidersStore(): Promise<ProvidersStore> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", PROVIDERS_SETTINGS_KEY)
      .maybeSingle();
    const raw = (data?.value ?? {}) as Partial<ProvidersStore>;
    const providers: Record<string, ProviderEntry> = {};
    for (const [id, entry] of Object.entries((raw.providers ?? {}) as Record<string, unknown>)) {
      providers[id] = normalizeEntry(id, entry);
    }
    return {
      active:
        typeof raw.active === "string" && getProviderSpec(raw.active) ? raw.active : EMPTY.active,
      providers,
    };
  } catch {
    return { active: EMPTY.active, providers: {} };
  }
}

async function persist(store: ProvidersStore): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin
    .from("site_settings")
    .upsert({ key: PROVIDERS_SETTINGS_KEY, value: store as never, is_public: false } as never, {
      onConflict: "key",
    });
}

/** Values saved in the CMS for one provider in its current mode (no env fallback). */
export async function getProviderValues(
  providerId: string,
  mode?: PaymentMode,
): Promise<ProviderValues> {
  const store = await loadProvidersStore();
  const entry = store.providers[providerId] ?? emptyEntry();
  return entry.modes[mode ?? entry.mode] ?? {};
}

/** Current mode of a provider (defaults to test until an admin switches it). */
export async function getProviderMode(providerId: string): Promise<PaymentMode> {
  const store = await loadProvidersStore();
  return store.providers[providerId]?.mode ?? "test";
}

export async function setProviderMode(providerId: string, mode: PaymentMode): Promise<PaymentMode> {
  const spec = getProviderSpec(providerId);
  if (!spec) throw new Error(`Unknown payment provider: ${providerId}`);
  const store = await loadProvidersStore();
  const entry = store.providers[providerId] ?? emptyEntry();
  entry.mode = mode;
  store.providers[providerId] = entry;
  await persist(store);
  return mode;
}

/** The gateway checkout must use right now. */
export async function getActiveProviderId(): Promise<string> {
  return (await loadProvidersStore()).active;
}

/**
 * Saves credentials for a provider. Blank fields keep the current value;
 * the literal "__clear__" removes a field. Unknown fields are ignored.
 */
export async function saveProviderValues(
  providerId: string,
  input: ProviderValues,
  mode?: PaymentMode,
): Promise<string[]> {
  const spec = getProviderSpec(providerId);
  if (!spec) throw new Error(`Unknown payment provider: ${providerId}`);
  const store = await loadProvidersStore();
  const entry = store.providers[providerId] ?? emptyEntry();
  const target: PaymentMode = mode ?? entry.mode;
  const current = { ...(entry.modes[target] ?? {}) };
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
  entry.modes[target] = current;
  entry.mode = target;
  store.providers[providerId] = entry;
  await persist(store);
  return changed.map((c) => `${target}:${c}`);
}

export async function setActiveProvider(providerId: string): Promise<string> {
  const spec = getProviderSpec(providerId);
  if (!spec) throw new Error(`Unknown payment provider: ${providerId}`);
  if (!spec.live)
    throw new Error(
      `${spec.name} is not wired into checkout yet — credentials can be stored, but it cannot be made active.`,
    );
  const status = await getProvidersStatus();
  const target = status.providers.find((p) => p.id === providerId);
  if (!target?.configured) {
    throw new Error(
      `${spec.name} is missing required credentials for its ${target?.mode ?? "test"} mode — save them before making it active.`,
    );
  }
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
    const entry = store.providers[spec.id] ?? emptyEntry();
    const saved = entry.modes[entry.mode] ?? {};
    const fields = spec.fields.map((f) => {
      const resolved = spec.id === "razorpay" ? rzpResolved[f.key] : undefined;
      const value = resolved ? resolved.value : (saved[f.key] ?? null);
      const source: "cms" | "env" | "none" = resolved ? resolved.source : value ? "cms" : "none";
      return { key: f.key, configured: !!value, masked: mask(value), source };
    });
    const requiredKeys = spec.fields.filter((f) => f.required).map((f) => f.key);
    const configured = requiredKeys.every((k) => fields.find((f) => f.key === k)?.configured);
    const modeConfigured = {
      test: requiredKeys.every((k) => !!(entry.modes.test ?? {})[k]),
      live: requiredKeys.every((k) => !!(entry.modes.live ?? {})[k]),
    };
    return {
      id: spec.id,
      configured,
      active: store.active === spec.id,
      mode: entry.mode,
      modeConfigured,
      fields,
    };
  });

  return { active: store.active, providers };
}
