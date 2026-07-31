import { createServerFn } from "@tanstack/react-start";
import type { PaymentConfigStatus, SelfTestResult, WebhookAlertConfig } from "@/lib/payment-config.server";

export type { PaymentConfigStatus, SelfTestResult, WebhookAlertConfig };

export const getPaymentConfigStatus = createServerFn({ method: "GET" }).handler(async (): Promise<PaymentConfigStatus> => {
  const { assertAdminRequest } = await import("@/lib/admin-guard.server");
  await assertAdminRequest();
  const { getConfigStatus } = await import("@/lib/payment-config.server");
  return getConfigStatus();
});

export const sendWebhookSelfTest = createServerFn({ method: "POST" }).handler(async (): Promise<SelfTestResult> => {
  const { assertAdminRequest } = await import("@/lib/admin-guard.server");
  await assertAdminRequest();
  const { sendSignedTestDelivery } = await import("@/lib/payment-config.server");
  return sendSignedTestDelivery();
});

export const updateWebhookAlertConfig = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const raw = (input ?? {}) as { enabled?: unknown; window_minutes?: unknown };
    const minutes = Number(raw.window_minutes);
    if (!Number.isFinite(minutes)) throw new Error("A valid window in minutes is required");
    return { enabled: !!raw.enabled, window_minutes: minutes };
  })
  .handler(async ({ data }): Promise<WebhookAlertConfig> => {
    const { assertAdminRequest } = await import("@/lib/admin-guard.server");
    await assertAdminRequest();
    const { saveAlertConfig } = await import("@/lib/payment-config.server");
    return saveAlertConfig(data);
  });
