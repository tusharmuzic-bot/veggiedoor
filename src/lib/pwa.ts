/**
 * Guarded service-worker registration.
 *
 * Refuses to register in any Lovable preview / dev / iframe context, and
 * supports a `?sw=off` kill switch. Everywhere else it uses the
 * `virtual:pwa-register` module from vite-plugin-pwa with autoUpdate.
 */

export type UpdateHandler = {
  onNeedRefresh: () => void;
  onOfflineReady: () => void;
};

function isPreviewOrDev(): boolean {
  if (typeof window === "undefined") return true;
  if (!import.meta.env.PROD) return true;
  try {
    if (window.top !== window.self) return true;
  } catch {
    return true;
  }
  const host = window.location.hostname;
  const url = new URL(window.location.href);
  if (url.searchParams.get("sw") === "off") return true;
  return (
    host.startsWith("id-preview--") ||
    host.startsWith("preview--") ||
    host === "lovableproject.com" ||
    host.endsWith(".lovableproject.com") ||
    host === "lovableproject-dev.com" ||
    host.endsWith(".lovableproject-dev.com") ||
    host === "beta.lovable.dev" ||
    host.endsWith(".beta.lovable.dev")
  );
}

async function unregisterAppSW() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.allSettled(
      regs
        .filter((r) => {
          const url = r.active?.scriptURL || r.installing?.scriptURL || r.waiting?.scriptURL || "";
          return url.endsWith("/sw.js");
        })
        .map((r) => r.unregister()),
    );
  } catch {
    /* silent */
  }
}

export function registerVeggieSW(handler: UpdateHandler): (() => Promise<void>) | null {
  if (isPreviewOrDev()) {
    void unregisterAppSW();
    return null;
  }
  let updater: ((reload?: boolean) => Promise<void>) | null = null;
  void import("virtual:pwa-register").then(({ registerSW }) => {
    updater = registerSW({
      immediate: true,
      onNeedRefresh: handler.onNeedRefresh,
      onOfflineReady: handler.onOfflineReady,
    });
  }).catch(() => {
    /* module unavailable — silent */
  });
  return async (reload = true) => {
    if (updater) await updater(reload);
  };
}