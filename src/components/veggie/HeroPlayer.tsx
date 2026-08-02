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
export function HeroPlayer({ src, mobileSrc, hlsUrl, poster, className }: {
  src?: string;
  mobileSrc?: string;
  hlsUrl?: string;
  poster?: string;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(false);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(true);
  const isMobile = useIsMobile();

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") { setActive(true); return; }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setActive(true);
          io.disconnect();
        }
      },
      { rootMargin: "300px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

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
      } catch { /* library failed to load — MP4 fallback still plays */ }
    })();
    return () => { cancelled = true; hls?.destroy(); };
  }, [hlsUrl, active, src]);

  const toggplePlay = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) { void v.play().catch(() => {}); setPlaying(true); }
    else { v.pause(); setPlaying(false); }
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

  if (failed || (!hlsUrl && !src)) {
    return (
      <div className="relative h-full w-full">
        {poster ? (
          <img src={poster} alt="" aria-hidden className={className ?? "h-full w-full object-cover object-center"} />
        ) : (
          <div className={`bg-muted ${className ?? "h-full w-full"}`} />
        )}
      </div>
    );
  }

  return (
    <div ref={wrapRef} className="group relative h-full w-full">
      <video
        ref={ref}
        key={hlsUrl || src}
        poster={poster || undefined}
        autoPlay={active}
        muted
        loop
        playsInline
        preload={active ? "auto" : "none"}
        onError={() => setFailed(true)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className={className ?? "h-full w-full object-cover object-center"}
      >
        {active && !hlsUrl && mobileSrc ? <source src={mobileSrc} media="(max-width: 768px)" type="video/mp4" /> : null}
        {active && !hlsUrl && src ? <source src={src} type="video/mp4" /> : null}
      </video>

      {/* Lightweight controls — no native chrome, keeps the cinematic look */}
      <div className={`pointer-events-none absolute bottom-3 right-3 flex gap-2 ${controlsVisible}`}>
        <button
          type="button"
          onClick={toggplePlay}
          aria-label={playing ? "Pause hero video" : "Play hero video"}
          className="pointer-events-auto grid size-9 place-items-center rounded-full bg-background/70 text-foreground backdrop-blur transition-colors hover:bg-background focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        </button>
        {isMobile ? null : <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? "Unmute hero video" : "Mute hero video"}
          className="pointer-events-auto grid size-9 place-items-center rounded-full bg-background/70 text-foreground backdrop-blur transition-colors hover:bg-background focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
        </button>}
      </div>
    </div>
  );
}
