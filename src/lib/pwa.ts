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

import { trackPwa } from "./pwa-analytics";

export function registerVeggieSW(
  handler: UpdateHandler,
): ((reload?: boolean) => Promise<void>) | null {
  if (isPreviewOrDev()) {
    void unregisterAppSW();
    return null;
  }
  trackPwa("pwa_register_start");
  let updater: ((reload?: boolean) => Promise<void>) | null = null;
  void import("virtual:pwa-register")
    .then(async ({ registerSW }) => {
      // Retire the previous all-navigation cache before activating the new
      // homepage-only worker; no account/checkout HTML should survive it.
      if ("caches" in window) await window.caches.delete("vd-html");
      updater = registerSW({
        immediate: true,
        onNeedRefresh: () => {
          trackPwa("pwa_update_available");
          handler.onNeedRefresh();
        },
        onOfflineReady: () => {
          trackPwa("pwa_offline_ready");
          handler.onOfflineReady();
        },
        onRegisteredSW: (url) => trackPwa("pwa_register_success", { url }),
        onRegisterError: (error: unknown) =>
          trackPwa("pwa_register_failed", {
            message: (error as Error)?.message ?? String(error),
          }),
      });
    })
    .catch((error: unknown) => {
      trackPwa("pwa_register_failed", {
        message: (error as Error)?.message ?? "virtual:pwa-register unavailable",
      });
    });
  return async (reload = true) => {
    if (!updater) return;
    try {
      await updater(reload);
    } catch (error) {
      trackPwa("pwa_update_reload_failed", {
        message: (error as Error)?.message ?? String(error),
      });
      throw error;
    }
  };
}
