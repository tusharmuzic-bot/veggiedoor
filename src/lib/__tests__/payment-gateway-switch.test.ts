/**
 * End-to-end (server-side) coverage for switching the active gateway and the
 * test/live mode: proves checkout resolves the credentials of the selected
 * provider + mode, and never charges with keys from the other mode.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const settings = new Map<string, unknown>();

vi.mock("@/integrations/supabase/client.server", () => {
  const table = () => ({
    select: () => ({
      eq: (_c: string, key: string) => ({
        maybeSingle: async () => ({
          data: settings.has(key) ? { value: settings.get(key) } : null,
          error: null,
        }),
      }),
    }),
    upsert: async (row: { key: string; value: unknown }) => {
      settings.set(row.key, row.value);
      return { error: null };
    },
  });
  return { supabaseAdmin: { from: table } };
});

const load = async () => ({
  store: await import("@/lib/payment-credentials.server"),
  rzp: await import("@/lib/razorpay-credentials.server"),
});

beforeEach(() => {
  settings.clear();
  vi.resetModules();
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
});

describe("payment gateway switching", () => {
  it("persists credentials per mode and keeps them isolated", async () => {
    const { store } = await load();
    await store.saveProviderValues(
      "razorpay",
      { key_id: "rzp_test_AAA", key_secret: "ts", webhook_secret: "tw" },
      "test",
    );
    await store.saveProviderValues(
      "razorpay",
      { key_id: "rzp_live_BBB", key_secret: "ls", webhook_secret: "lw" },
      "live",
    );

    expect((await store.getProviderValues("razorpay", "test")).key_id).toBe("rzp_test_AAA");
    expect((await store.getProviderValues("razorpay", "live")).key_id).toBe("rzp_live_BBB");
  });

  it("resolves the credentials of the currently selected mode", async () => {
    const { store, rzp } = await load();
    await store.saveProviderValues(
      "razorpay",
      { key_id: "rzp_test_AAA", key_secret: "ts", webhook_secret: "tw" },
      "test",
    );
    await store.saveProviderValues(
      "razorpay",
      { key_id: "rzp_live_BBB", key_secret: "ls", webhook_secret: "lw" },
      "live",
    );

    await store.setProviderMode("razorpay", "test");
    expect((await rzp.requireRazorpayApiKeys()).keyId).toBe("rzp_test_AAA");
    expect(await rzp.getRazorpayWebhookSecret()).toBe("tw");

    await store.setProviderMode("razorpay", "live");
    expect((await rzp.requireRazorpayApiKeys()).keyId).toBe("rzp_live_BBB");
    expect(await rzp.getRazorpayWebhookSecret()).toBe("lw");
  });

  it("never charges with keys belonging to the other mode", async () => {
    const { store, rzp } = await load();
    // A live key mistakenly stored under the test slot.
    await store.saveProviderValues(
      "razorpay",
      { key_id: "rzp_live_BBB", key_secret: "ls" },
      "test",
    );
    await store.setProviderMode("razorpay", "test");
    await expect(rzp.requireRazorpayApiKeys()).rejects.toThrow(/MODE_MISMATCH/);
  });

  it("refuses to activate a provider without credentials for its mode", async () => {
    const { store } = await load();
    await expect(store.setActiveProvider("phonepe")).rejects.toThrow(/not wired into checkout/);
    await expect(store.setActiveProvider("nope")).rejects.toThrow(/Unknown payment provider/);
    await expect(store.setActiveProvider("razorpay")).rejects.toThrow(
      /missing required credentials/,
    );
  });

  it("checkout honours the active provider", async () => {
    const { store } = await load();
    await store.saveProviderValues(
      "razorpay",
      { key_id: "rzp_test_AAA", key_secret: "super-secret-value", webhook_secret: "tw" },
      "test",
    );
    await store.setProviderMode("razorpay", "test");
    await store.setActiveProvider("razorpay");
    expect(await store.getActiveProviderId()).toBe("razorpay");

    const status = await store.getProvidersStatus();
    const razorpay = status.providers.find((p) => p.id === "razorpay")!;
    expect(razorpay.active).toBe(true);
    expect(razorpay.mode).toBe("test");
    expect(razorpay.modeConfigured).toEqual({ test: true, live: false });
    // Secrets are never exposed in the admin status payload.
    expect(JSON.stringify(status)).not.toContain("super-secret-value");
  });
});
