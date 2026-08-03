import { createServerFn } from "@tanstack/react-start";
import type {
  PaymentConfigStatus,
  SelfTestResult,
  WebhookAlertConfig,
} from "@/lib/payment-config.server";
import type { AdminAuditRow } from "@/lib/admin-audit.server";
import type { PaymentMode, PaymentProvidersStatus } from "@/lib/payment-providers";

export type {
  PaymentConfigStatus,
  SelfTestResult,
  WebhookAlertConfig,
  AdminAuditRow,
  PaymentProvidersStatus,
  PaymentMode,
};

export const getPaymentProvidersStatus = createServerFn({ method: "GET" }).handler(
  async (): Promise<PaymentProvidersStatus> => {
    const { assertAdminRequest } = await import("@/lib/admin-guard.server");
    await assertAdminRequest();
    const { getProvidersStatus } = await import("@/lib/payment-credentials.server");
    return getProvidersStatus();
  },
);

export const savePaymentProviderCredentials = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const raw = (input ?? {}) as { provider?: unknown; values?: unknown };
    const provider = typeof raw.provider === "string" ? raw.provider.trim() : "";
    if (!provider) throw new Error("A provider is required");
    const values: Record<string, string> = {};
    for (const [k, v] of Object.entries((raw.values ?? {}) as Record<string, unknown>)) {
      if (typeof v === "string") values[k] = v;
    }
    const mode: PaymentMode | undefined =
      (raw as { mode?: unknown }).mode === "live"
        ? "live"
        : (raw as { mode?: unknown }).mode === "test"
          ? "test"
          : undefined;
    if (provider === "razorpay") {
      const keyId = (values.key_id ?? "").trim();
      if (keyId && keyId !== "__clear__" && !/^rzp_(test|live)_/.test(keyId)) {
        throw new Error("Key ID must start with rzp_test_ or rzp_live_");
      }
      if (mode && keyId && keyId !== "__clear__" && !keyId.startsWith(`rzp_${mode}_`)) {
        throw new Error(
          `This Key ID is a ${keyId.startsWith("rzp_live_") ? "live" : "test"} key — switch the provider to that mode before saving it.`,
        );
      }
    }
    return { provider, values, mode };
  })
  .handler(async ({ data }): Promise<PaymentProvidersStatus> => {
    const { assertAdminRequest } = await import("@/lib/admin-guard.server");
    const actorId = await assertAdminRequest();
    const { saveProviderValues, getProvidersStatus } =
      await import("@/lib/payment-credentials.server");
    const changed = await saveProviderValues(data.provider, data.values, data.mode);
    const { recordAdminAudit } = await import("@/lib/admin-audit.server");
    await recordAdminAudit({
      actorId,
      action: "payment_config.provider_updated",
      entity: "payment_config",
      entityId: data.provider,
      route: "/admin/payments-config",
      // Never log values — only which fields changed.
      metadata: { provider: data.provider, mode: data.mode ?? "current", changed },
    });
    return getProvidersStatus();
  });

export const setPaymentProviderMode = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const raw = (input ?? {}) as { provider?: unknown; mode?: unknown };
    const provider = typeof raw.provider === "string" ? raw.provider.trim() : "";
    if (!provider) throw new Error("A provider is required");
    if (raw.mode !== "test" && raw.mode !== "live") throw new Error("Mode must be test or live");
    return { provider, mode: raw.mode as PaymentMode };
  })
  .handler(async ({ data }): Promise<PaymentProvidersStatus> => {
    const { assertAdminRequest } = await import("@/lib/admin-guard.server");
    const actorId = await assertAdminRequest();
    const { setProviderMode, getProvidersStatus } =
      await import("@/lib/payment-credentials.server");
    await setProviderMode(data.provider, data.mode);
    const { recordAdminAudit } = await import("@/lib/admin-audit.server");
    await recordAdminAudit({
      actorId,
      action: "payment_config.provider_mode_changed",
      entity: "payment_config",
      entityId: data.provider,
      route: "/admin/payments-config",
      metadata: { provider: data.provider, mode: data.mode },
    });
    return getProvidersStatus();
  });

export const setActivePaymentProvider = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const provider =
      typeof (input as { provider?: unknown })?.provider === "string"
        ? String((input as { provider: string }).provider).trim()
        : "";
    if (!provider) throw new Error("A provider is required");
    return { provider };
  })
  .handler(async ({ data }): Promise<PaymentProvidersStatus> => {
    const { assertAdminRequest } = await import("@/lib/admin-guard.server");
    const actorId = await assertAdminRequest();
    const { setActiveProvider, getProvidersStatus } =
      await import("@/lib/payment-credentials.server");
    await setActiveProvider(data.provider);
    const { recordAdminAudit } = await import("@/lib/admin-audit.server");
    await recordAdminAudit({
      actorId,
      action: "payment_config.active_provider_changed",
      entity: "payment_config",
      entityId: data.provider,
      route: "/admin/payments-config",
      metadata: { provider: data.provider },
    });
    return getProvidersStatus();
  });

export const getPaymentConfigStatus = createServerFn({ method: "GET" }).handler(
  async (): Promise<PaymentConfigStatus> => {
    const { assertAdminRequest } = await import("@/lib/admin-guard.server");
    await assertAdminRequest();
    const { getConfigStatus } = await import("@/lib/payment-config.server");
    return getConfigStatus();
  },
);

export const sendWebhookSelfTest = createServerFn({ method: "POST" }).handler(
  async (): Promise<SelfTestResult> => {
    const { assertAdminRequest } = await import("@/lib/admin-guard.server");
    const actorId = await assertAdminRequest();
    const { sendSignedTestDelivery } = await import("@/lib/payment-config.server");
    const result = await sendSignedTestDelivery();
    const { recordAdminAudit } = await import("@/lib/admin-audit.server");
    await recordAdminAudit({
      actorId,
      action: "webhook.self_test",
      entity: "payment_config",
      entityId: result.eventId,
      route: "/admin/payments-config",
      metadata: {
        signature_verified: result.signatureVerified,
        http_status: result.httpStatus,
        delivery_status: result.deliveryStatus,
        reason: result.reason,
        endpoint: result.endpoint,
      },
    });
    return result;
  },
);

export const updateWebhookAlertConfig = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const raw = (input ?? {}) as { enabled?: unknown; window_minutes?: unknown };
    const minutes = Number(raw.window_minutes);
    if (!Number.isFinite(minutes)) throw new Error("A valid window in minutes is required");
    return { enabled: !!raw.enabled, window_minutes: minutes };
  })
  .handler(async ({ data }): Promise<WebhookAlertConfig> => {
    const { assertAdminRequest } = await import("@/lib/admin-guard.server");
    const actorId = await assertAdminRequest();
    const { saveAlertConfig, loadAlertConfigPublic } = await import("@/lib/payment-config.server");
    const before = await loadAlertConfigPublic();
    const saved = await saveAlertConfig(data);
    const { recordAdminAudit } = await import("@/lib/admin-audit.server");
    await recordAdminAudit({
      actorId,
      action: "payment_config.alerts_updated",
      entity: "payment_config",
      entityId: "webhook_alerts",
      route: "/admin/payments-config",
      metadata: { before, after: saved },
    });
    return saved;
  });

export const getPaymentAuditTrail = createServerFn({ method: "GET" }).handler(
  async (): Promise<AdminAuditRow[]> => {
    const { assertAdminRequest } = await import("@/lib/admin-guard.server");
    await assertAdminRequest();
    const { listPaymentAudit } = await import("@/lib/admin-audit.server");
    return listPaymentAudit(50);
  },
);

export const saveRazorpayKeys = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const raw = (input ?? {}) as Record<string, unknown>;
    const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
    const keyId = text(raw.key_id);
    if (keyId && keyId !== "__clear__" && !/^rzp_(test|live)_/.test(keyId)) {
      throw new Error("Key ID must start with rzp_test_ or rzp_live_");
    }
    return {
      key_id: keyId,
      key_secret: text(raw.key_secret),
      webhook_secret: text(raw.webhook_secret),
    };
  })
  .handler(async ({ data }): Promise<PaymentConfigStatus> => {
    const { assertAdminRequest } = await import("@/lib/admin-guard.server");
    const actorId = await assertAdminRequest();
    const { saveRazorpayCredentials } = await import("@/lib/razorpay-credentials.server");
    await saveRazorpayCredentials(data);
    const { recordAdminAudit } = await import("@/lib/admin-audit.server");
    await recordAdminAudit({
      actorId,
      action: "payment_config.credentials_updated",
      entity: "payment_config",
      entityId: "razorpay_credentials",
      route: "/admin/payments-config",
      metadata: {
        // Never log values — only which fields were changed or cleared.
        key_id: data.key_id ? (data.key_id === "__clear__" ? "cleared" : "updated") : "unchanged",
        key_secret: data.key_secret
          ? data.key_secret === "__clear__"
            ? "cleared"
            : "updated"
          : "unchanged",
        webhook_secret: data.webhook_secret
          ? data.webhook_secret === "__clear__"
            ? "cleared"
            : "updated"
          : "unchanged",
      },
    });
    const { getConfigStatus } = await import("@/lib/payment-config.server");
    return getConfigStatus();
  });
