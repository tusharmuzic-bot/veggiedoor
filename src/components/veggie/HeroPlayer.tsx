import { useEffect, useRef } from "react";

/**
 * Hero background video player.
 *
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

  useEffect(() => {
    const video = ref.current;
    if (!video || !hlsUrl) return;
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
          // Prefer lower start bitrate on mobile / save-data links.
          startLevel: -1,
          capLevelToPlayerSize: true,
          maxBufferLength: 12,
        });
        instance.loadSource(hlsUrl);
        instance.attachMedia(video);
        hls = instance;
        instance.on(Hls.Events.MANIFEST_PARSED, () => { void video.play().catch(() => {}); });
      } catch { /* library failed to load — MP4 fallback still plays */ }
    })();
    return () => { cancelled = true; hls?.destroy(); };
  }, [hlsUrl]);

  return (
    <video
      ref={ref}
      key={hlsUrl || src}
      poster={poster || undefined}
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
      className={className}
    >
      {!hlsUrl && mobileSrc ? <source src={mobileSrc} media="(max-width: 768px)" type="video/mp4" /> : null}
      {!hlsUrl && src ? <source src={src} type="video/mp4" /> : null}
    </video>
  );
}
