// Shows a persistent, dismissible toast whenever the preference sync
// circuit-breaker/backoff engages, so signed-in users know their
// sound/notification changes may be delayed and can trigger a retry.
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import {
  subscribePrefsSyncStatus,
  retryPrefsSyncNow,
  type PrefsSyncStatus,
} from "@/lib/prefs-sync";

const TOAST_ID = "prefs-sync-status";

function message(s: PrefsSyncStatus): string {
  if (s.state === "breaker_open") {
    return "Preference sync paused after repeated rate limits. Your device still remembers your choices; they'll sync when you retry.";
  }
  const secs = Math.max(
    1,
    Math.ceil((s.state === "backing_off" ? s.retryAt - Date.now() : 0) / 1000),
  );
  return `Preference sync is being rate-limited — retrying in ~${secs}s.`;
}

export function PrefsSyncStatus() {
  const lastState = useRef<PrefsSyncStatus["state"] | null>(null);
  useEffect(() => {
    return subscribePrefsSyncStatus((s) => {
      if (s.state === "idle") {
        if (lastState.current && lastState.current !== "idle") toast.dismiss(TOAST_ID);
        lastState.current = "idle";
        return;
      }
      lastState.current = s.state;
      toast.warning(message(s), {
        id: TOAST_ID,
        duration: Infinity,
        action: { label: "Retry now", onClick: () => retryPrefsSyncNow() },
      });
    });
  }, []);
  return null;
}
