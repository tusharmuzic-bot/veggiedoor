// Sends one anonymous speed sample per visit (25% of storefront visits) after the page settles.
export function installPerfBeacon() {
  if (typeof window === "undefined" || !("PerformanceObserver" in window)) return;
  if (location.pathname.startsWith("/admin") || Math.random() > 0.25) return;
  let lcp = 0;
  let cls = 0;
  try {
    new PerformanceObserver((l) => {
      const e = l.getEntries();
      lcp = e[e.length - 1]?.startTime ?? lcp;
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => {
      for (const e of l.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[])
        if (!e.hadRecentInput) cls += e.value;
    }).observe({ type: "layout-shift", buffered: true });
  } catch {
    /* unsupported */
  }
  let sent = false;
  const send = () => {
    if (sent) return;
    sent = true;
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const res = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    const imgs = res.filter((r) => r.initiatorType === "img" || /\.(webp|jpe?g|png|avif)(\?|$)/i.test(r.name));
    const kb = (a: PerformanceResourceTiming[]) => a.reduce((s, r) => s + (r.transferSize || 0), 0) / 1024;
    const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime;
    const body = JSON.stringify({
      path: location.pathname,
      device: matchMedia("(max-width: 767px)").matches ? "mobile" : "desktop",
      ttfb_ms: nav?.responseStart,
      fcp_ms: fcp,
      lcp_ms: lcp || undefined,
      cls: Math.min(cls, 10),
      page_kb: kb(res) + (nav?.transferSize ?? 0) / 1024,
      image_kb: kb(imgs),
      image_count: imgs.length,
    });
    navigator.sendBeacon?.("/api/public/perf", new Blob([body], { type: "application/json" }));
  };
  addEventListener("visibilitychange", () => document.visibilityState === "hidden" && send(), { once: true });
  setTimeout(send, 15_000);
}
