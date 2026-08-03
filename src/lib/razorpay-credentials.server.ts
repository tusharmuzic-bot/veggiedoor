/**
 * Resolves Razorpay credentials for every server-side caller.
 *
 * Priority: credentials saved by an admin in the CMS (Admin → Payment config)
 * override the environment secrets, so keys can be rotated without a redeploy.
 * Values are stored in the private `site_settings` row `razorpay_credentials`
 * (is_public = false) and are only ever read through the service-role client.
 */
export type RazorpayCredentials = {
  keyId: string | null;
  keySecret: string | null;
  webhookSecret: string | null;
  source: {
    keyId: "cms" | "env" | "none";
    keySecret: "cms" | "env" | "none";
    webhookSecret: "cms" | "env" | "none";
  };
};

type StoredCredentials = { key_id?: string; key_secret?: string; webhook_secret?: string };

const SETTINGS_KEY = "razorpay_credentials";

async function loadStored(): Promise<StoredCredentials> {
  try {
    // New multi-provider store wins, legacy single-provider row is the fallback.
    const { getProviderValues } = await import("@/lib/payment-credentials.server");
    const fromStore = (await getProviderValues("razorpay")) as StoredCredentials;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", SETTINGS_KEY)
      .maybeSingle();
    const legacy = (data?.value ?? {}) as StoredCredentials;
    return {
      ...legacy,
      ...Object.fromEntries(Object.entries(fromStore).filter(([, v]) => !!v)),
    } as StoredCredentials;
  } catch {
    return {};
  }
}

function pick(
  stored: string | undefined,
  env: string | undefined,
): [string | null, "cms" | "env" | "none"] {
  const s = stored?.trim();
  if (s) return [s, "cms"];
  const e = env?.trim();
  if (e) return [e, "env"];
  return [null, "none"];
}

export async function getRazorpayCredentials(): Promise<RazorpayCredentials> {
  const stored = await loadStored();
  const [keyId, keyIdSource] = pick(stored.key_id, process.env.RAZORPAY_KEY_ID);
  const [keySecret, keySecretSource] = pick(stored.key_secret, process.env.RAZORPAY_KEY_SECRET);
  const [webhookSecret, webhookSource] = pick(
    stored.webhook_secret,
    process.env.RAZORPAY_WEBHOOK_SECRET,
  );
  return {
    keyId,
    keySecret,
    webhookSecret,
    source: { keyId: keyIdSource, keySecret: keySecretSource, webhookSecret: webhookSource },
  };
}

/** Throws a friendly error when API keys are missing. */
export async function requireRazorpayApiKeys(): Promise<{ keyId: string; keySecret: string }> {
  const { keyId, keySecret } = await getRazorpayCredentials();
  if (!keyId || !keySecret) throw new Error("Razorpay is not configured");
  // Mode safety: never charge with keys that belong to the other mode.
  const { getProviderMode } = await import("@/lib/payment-credentials.server");
  const mode = await getProviderMode("razorpay");
  if (/^rzp_(test|live)_/.test(keyId) && !keyId.startsWith(`rzp_${mode}_`)) {
    throw new Error(
      `MODE_MISMATCH: Razorpay is set to ${mode} mode but the resolved Key ID is a ${
        keyId.startsWith("rzp_live_") ? "live" : "test"
      } key. Fix this in Admin → Payment config before taking payments.`,
    );
  }
  return { keyId, keySecret };
}

export async function getRazorpayWebhookSecret(): Promise<string | null> {
  return (await getRazorpayCredentials()).webhookSecret;
}

export type SaveCredentialsInput = {
  key_id?: string | null;
  key_secret?: string | null;
  webhook_secret?: string | null;
};

/**
 * Saves credentials entered in the admin panel. Blank fields keep the existing
 * stored value; the literal string "__clear__" removes it (falling back to env).
 */
export async function saveRazorpayCredentials(
  input: SaveCredentialsInput,
): Promise<StoredCredentials> {
  const current = await loadStored();
  const next: StoredCredentials = { ...current };
  const apply = (field: keyof StoredCredentials, value: string | null | undefined) => {
    if (value == null) return;
    const v = value.trim();
    if (!v) return;
    if (v === "__clear__") delete next[field];
    else next[field] = v;
  };
  apply("key_id", input.key_id);
  apply("key_secret", input.key_secret);
  apply("webhook_secret", input.webhook_secret);

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin
    .from("site_settings")
    .upsert({ key: SETTINGS_KEY, value: next as never, is_public: false } as never, {
      onConflict: "key",
    });
  return next;
}

export function maskSecret(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.length <= 10 ? `${value.slice(0, 3)}…` : `${value.slice(0, 6)}…${value.slice(-3)}`;
}
