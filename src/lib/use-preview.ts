// Preview mode: when an authenticated admin appends ?preview=1 (or has the
// preview session flag), draft rows become visible. Public visitors never see drafts.
import { useEffect, useState } from "react";
import { useLocation } from "@tanstack/react-router";

const KEY = "veggiedoor-preview";

export function setPreviewCookie(on: boolean) {
  if (typeof window === "undefined") return;
  if (on) window.sessionStorage.setItem(KEY, "1");
  else window.sessionStorage.removeItem(KEY);
}

export function isPreviewActive(): boolean {
  if (typeof window === "undefined") return false;
  const url = new URL(window.location.href);
  if (url.searchParams.get("preview") === "1") return true;
  return window.sessionStorage.getItem(KEY) === "1";
}

export function usePreviewMode() {
  const loc = useLocation();
  // Never read sessionStorage during the initial render: the server cannot
  // see it, so seeding state from storage causes a hydration mismatch.
  const [on, setOn] = useState<boolean>(false);
  useEffect(() => {
    const active = isPreviewActive();
    if (active) setPreviewCookie(true);
    setOn(active);
  }, [loc.pathname, loc.search]);
  return on;
}
