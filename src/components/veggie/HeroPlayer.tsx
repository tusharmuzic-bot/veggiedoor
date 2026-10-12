import { useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * Hero background video player.
 *
 * - Lazily starts downloading only when the player scrolls near the viewport.
 * - When `hlsUrl` is set, loads an adaptive HLS playlist via hls.js on
 *   non-Safari browsers, or native HLS on Safari.
 * - Otherwise, plays the MP4 `src` (with an optional smaller mobile
 *   `mobileSrc` served via <source media="(max-width: 768px)">).
 * - Always renders `poster` so the first frame is instant.
 *
 * Client-only: dynamic import of hls.js keeps SSR + non-video visitors free
 * of the ~130 KB payload.
 */
export function HeroPlayer({
  src,
  mobileSrc,
  webmSrc,
  hlsUrl,
  poster,
  className,
}: {
  src?: string;
  mobileSrc?: string;
  webmSrc?: string;
  hlsUrl?: string;
  poster?: string;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(false);
  const [mediaReady, setMediaReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const isMobile = useIsMobile();
  const chosenSrc = (isMobile && mobileSrc) || src || webmSrc;

  // Keep video bytes and decoder work out of the critical rendering path.
  // The poster remains the immediate LCP image; video starts once the browser
  // has had idle time to finish the interactive storefront.
  useEffect(() => {
    let idle: number | undefined;
    let timer: number | undefined;
    const schedule = () => {
      // Idle callbacks can fire immediately after hydration, while the LCP
      // image/fonts are still downloading. Wait for load before scheduling.
      timer = window.setTimeout(() => {
        if (window.requestIdleCallback) {
          idle = window.requestIdleCallback(() => setMediaReady(true), { timeout: 3500 });
        } else {
          setMediaReady(true);
        }
      }, 1500);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    return () => {
      window.removeEventListener("load", schedule);
      if (timer !== undefined) window.clearTimeout(timer);
      if (idle !== undefined) window.cancelIdleCallback?.(idle);
    };
  }, []);

  // Non-blocking telemetry: streaming problems surface in /admin/errors.
  const logStreamIssue = (message: string, context: Record<string, unknown>) => {
    void import("@/lib/client-error-reporting")
      .then((m) => m.captureClientError(new Error(message), { mechanism: "hero-video", context }))
      .catch(() => {});
  };

  // Start loading when the player nears the viewport, and — crucially for
  // mobile Safari — stop decoding frames whenever it scrolls away or the tab
  // is hidden. A decoding video pinned off-screen keeps a GPU surface alive
  // and is a common cause of the WebKit render process being killed.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setActive(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((e) => e.isIntersecting);
        if (visible && mediaReady) setActive(true);
        const video = ref.current;
        if (!video) return;
        if (visible) {
          if (video.paused && !document.hidden) void video.play().catch(() => {});
        } else if (!video.paused) {
          video.pause();
        }
      },
      { rootMargin: "300px 0px", threshold: 0 },
    );
    io.observe(el);

    const onVisibility = () => {
      const video = ref.current;
      if (!video) return;
      if (document.hidden) video.pause();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [mediaReady]);

  useEffect(() => {
    const video = ref.current;
    if (!video || !hlsUrl || !active) return;
    // Safari / iOS play HLS natively.
    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = hlsUrl;
      void video.play().catch(() => {});
      return;
    }
    let hls: { destroy: () => void } | null = null;
    let cancelled = false;
    (async () => {
      try {
        const mod = await import("hls.js");
        const Hls = mod.default;
        if (cancelled || !Hls.isSupported()) {
          // Fall back to the MP4 source list already declared.
          return;
        }
        const instance = new Hls({
          // Start at the highest rendition, then let ABR adapt down if the
          // connection can't sustain it.
          startLevel: -1,
          autoStartLoad: true,
          capLevelToPlayerSize: false,
          maxBufferLength: 20,
        });
        instance.loadSource(hlsUrl);
        instance.attachMedia(video);
        hls = instance;
        instance.on(Hls.Events.MANIFEST_PARSED, (_e, data) => {
          // Pick the top-quality level for first paint on capable links.
          const top = (data?.levels?.length ?? 1) - 1;
          if (top > 0) instance.startLevel = top;
          void video.play().catch(() => {});
        });
        instance.on(Hls.Events.ERROR, (_e, data) => {
          if (!data?.fatal) return;
          logStreamIssue(`Hero HLS fatal error: ${data?.details ?? "unknown"}`, {
            type: data?.type,
            details: data?.details,
            hlsUrl,
            hasMp4Fallback: !!src,
          });
          // Streaming died — drop to the MP4 source, or the poster if none.
          instance.destroy();
          hls = null;
          if (src) {
            video.src = src;
            void video.play().catch(() => setFailed(true));
          } else {
            setFailed(true);
          }
        });
      } catch (e) {
        // library failed to load — MP4 fallback still plays
        logStreamIssue("Hero HLS library failed to load", { hlsUrl, reason: String(e) });
      }
    })();
    return () => {
      cancelled = true;
      hls?.destroy();
    };
  }, [hlsUrl, active, src]);

  const toggplePlay = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) {
      void v.play().catch(() => {});
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  const toggleMute = () => {
    const v = ref.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };

  const controlsVisible = isMobile
    ? "opacity-100"
    : "opacity-0 transition-opacity duration-200 focus-within:opacity-100 group-hover:opacity-100";

  if (failed || (!hlsUrl && !src && !webmSrc)) {
    return (
      <div className="relative h-full w-full">
        {poster ? (
          <img
            src={poster}
            alt=""
            aria-hidden
            className={className ?? "h-full w-full object-cover object-center"}
          />
        ) : (
          <div className={`bg-muted ${className ?? "h-full w-full"}`} />
        )}
      </div>
    );
  }

  return (
    <div ref={wrapRef} className="group relative h-full w-full">
      {/* Lightweight shimmer while the first frame is still on the way. */}
      {!started && !poster ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden bg-muted/60"
        >
          <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite] bg-gradient-to-r from-transparent via-foreground/10 to-transparent" />
        </div>
      ) : null}
      <video
        ref={ref}
        key={hlsUrl || chosenSrc}
        poster={poster || undefined}
        autoPlay={active}
        muted
        loop
        playsInline
        preload={active ? "auto" : "none"}
        onError={(event) => {
          // A failing <source> also surfaces here; only give up once the
          // element itself has exhausted every candidate source.
          const video = ref.current;
          if (event.target !== video) return;
          if (video && video.networkState !== video.NETWORK_NO_SOURCE && !video.error) return;
          logStreamIssue("Hero video element error", { hlsUrl, src, webmSrc });
          setFailed(true);
        }}
        onLoadedData={() => setStarted(true)}
        onPlaying={() => {
          setStarted(true);
          setPlaying(true);
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className={className ?? "h-full w-full object-cover object-center"}
      >
        {/* One source only: listing several lets browsers fetch more than one
          file. Phones get the small cut; others prefer MP4, then WebM. */}
        {active && !hlsUrl && chosenSrc ? (
          <source src={chosenSrc} type={chosenSrc === webmSrc ? "video/webm" : "video/mp4"} />
        ) : null}
      </video>

      {/* Lightweight controls — no native chrome, keeps the cinematic look */}
      <div
        className={`pointer-events-none absolute bottom-3 right-3 flex gap-2 ${controlsVisible}`}
      >
        <button
          type="button"
          onClick={toggplePlay}
          aria-label={playing ? "Pause hero video" : "Play hero video"}
          className="pointer-events-auto grid size-9 place-items-center rounded-full bg-background/70 text-foreground backdrop-blur transition-colors hover:bg-background focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        </button>
        {isMobile ? null : (
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? "Unmute hero video" : "Mute hero video"}
            className="pointer-events-auto grid size-9 place-items-center rounded-full bg-background/70 text-foreground backdrop-blur transition-colors hover:bg-background focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          </button>
        )}
      </div>
    </div>
  );
}
