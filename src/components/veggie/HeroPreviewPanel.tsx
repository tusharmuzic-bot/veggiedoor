import { useState } from "react";
import { Monitor, Smartphone, Tablet, Eye, EyeOff, Rocket, Loader2 } from "lucide-react";

type HeroConfig = {
  hero_video_url?: string;
  hero_video_url_mobile?: string;
  hero_video_hls_url?: string;
  hero_video_enabled?: boolean;
  hero_poster_url?: string;
  hero_overlay_opacity?: number;
  hero_headline?: string;
  hero_subtitle?: string;
};

/**
 * Live preview panel for the cinematic hero. Renders the exact composition
 * the storefront uses (video/poster + gradient overlay + headline block) at
 * three simulated device widths so admins can review before hitting Save.
 */
export function HeroPreviewPanel({
  config,
  published,
  onPublish,
}: {
  config: HeroConfig;
  published?: HeroConfig;
  onPublish?: () => Promise<void> | void;
}) {
  const [device, setDevice] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [compare, setCompare] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const heroKeys: (keyof HeroConfig)[] = [
    "hero_video_url",
    "hero_video_url_mobile",
    "hero_video_hls_url",
    "hero_video_enabled",
    "hero_poster_url",
    "hero_overlay_opacity",
  ];
  const dirty = !published
    ? true
    : heroKeys.some((k) => (config[k] ?? null) !== (published[k] ?? null));

  const size =
    device === "mobile"
      ? "w-[390px] h-[280px]"
      : device === "tablet"
        ? "w-[720px] h-[380px]"
        : "w-full h-[460px]";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/40 px-3 py-2">
        <div className="flex items-center gap-1">
          <DevBtn
            active={device === "desktop"}
            onClick={() => setDevice("desktop")}
            icon={<Monitor className="size-3.5" />}
            label="Desktop"
          />
          <DevBtn
            active={device === "tablet"}
            onClick={() => setDevice("tablet")}
            icon={<Tablet className="size-3.5" />}
            label="Tablet"
          />
          <DevBtn
            active={device === "mobile"}
            onClick={() => setDevice("mobile")}
            icon={<Smartphone className="size-3.5" />}
            label="Mobile"
          />
        </div>
        <div className="flex items-center gap-2">
          {published ? (
            <button
              type="button"
              onClick={() => setCompare((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              {compare ? <EyeOff className="size-3" /> : <Eye className="size-3" />}
              {compare ? "Hide published" : "Compare to published"}
            </button>
          ) : null}
          {onPublish ? (
            <button
              type="button"
              disabled={publishing || !dirty}
              onClick={async () => {
                setPublishing(true);
                try {
                  await onPublish();
                } finally {
                  setPublishing(false);
                }
              }}
              title={dirty ? "Publish hero changes now" : "Nothing to publish"}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground shadow-sm disabled:opacity-40"
            >
              {publishing ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <Rocket className="size-3" />
              )}
              {publishing ? "Publishing…" : "Publish hero"}
            </button>
          ) : null}
        </div>
      </div>

      <div className="overflow-x-auto">
        <div className="mx-auto flex flex-col items-center gap-4">
          <FrameLabel text="Draft (unsaved)" tone="draft" />
          <PreviewFrame config={config} sizeClass={size} device={device} />
          {compare && published ? (
            <>
              <FrameLabel text="Currently published" tone="live" />
              <PreviewFrame config={published} sizeClass={size} device={device} />
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function DevBtn({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
    >
      {icon}
      {label}
    </button>
  );
}

function FrameLabel({ text, tone }: { text: string; tone: "draft" | "live" }) {
  const styles =
    tone === "draft"
      ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
      : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${styles}`}
    >
      {text}
    </span>
  );
}

function PreviewFrame({
  config,
  sizeClass,
  device,
}: {
  config: HeroConfig;
  sizeClass: string;
  device: "desktop" | "tablet" | "mobile";
}) {
  const overlay = config.hero_overlay_opacity ?? 0.45;
  const mobileSrc = config.hero_video_url_mobile || config.hero_video_url;
  const src = device === "mobile" ? mobileSrc : config.hero_video_url;
  const isHls = !!config.hero_video_hls_url;
  return (
    <div
      className={`relative overflow-hidden rounded-2xl ring-1 ring-border/60 bg-black ${sizeClass}`}
    >
      {config.hero_video_enabled && src ? (
        <video
          key={src}
          src={src}
          poster={config.hero_poster_url || undefined}
          autoPlay
          muted
          loop
          playsInline
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : config.hero_poster_url ? (
        <img
          src={config.hero_poster_url}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center text-xs text-white/60">
          No hero media set
        </div>
      )}
      {isHls ? (
        <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-emerald-300 ring-1 ring-emerald-400/40">
          HLS adaptive
        </span>
      ) : null}
      <div
        className="absolute inset-0 bg-gradient-to-b from-transparent via-black/30 to-black"
        style={{ opacity: Math.min(1, overlay + 0.3) }}
      />
      <div className="absolute inset-x-0 bottom-0 p-6 text-white">
        <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/70">
          VeggieDoor · Preview
        </p>
        <h3 className="mt-1 font-serif text-2xl leading-tight sm:text-3xl">
          {config.hero_headline || "Sourced from the soil, delivered in hours."}
        </h3>
        {config.hero_subtitle ? (
          <p className="mt-1 max-w-md text-xs text-white/80">{config.hero_subtitle}</p>
        ) : null}
      </div>
    </div>
  );
}
