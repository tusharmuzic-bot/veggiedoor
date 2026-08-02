import { createServerFn } from "@tanstack/react-start";
import type { PaymentMode } from "@/lib/payment-providers";

/**
 * Public, non-sensitive view of the gateway checkout will actually use.
 * Never returns credentials — only which provider is active, its mode
 * (test/live) and whether it is ready to charge.
 */
export type ActiveGatewayInfo = {
  id: string;
  name: string;
  mode: PaymentMode;
  ready: boolean;
  supported: boolean;
};

export const getActiveGateway = createServerFn({ method: "GET" }).handler(
  async (): Promise<ActiveGatewayInfo> => {
    const { getProvidersStatus } = await import("@/lib/payment-credentials.server");
    const { getProviderSpec } = await import("@/lib/payment-providers");
    const status = await getProvidersStatus();
    const entry = status.providers.find((p) => p.id === status.active);
    const spec = getProviderSpec(status.active);
    return {
      id: status.active,
      name: spec?.name ?? status.active,
      mode: entry?.mode ?? "test",
      ready: !!entry?.configured,
      supported: !!spec?.live,
    };
  },
);
