import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { PlayCircle, Filter } from "lucide-react";
import { listPublicVideos, youtubeThumbnail, type DbVideo } from "@/lib/videos.functions";
import { PageShell } from "@/components/veggie/PageShell";

export const videosQueryOptions = queryOptions({
  queryKey: ["public-videos"],
  queryFn: () => listPublicVideos(),
  staleTime: 60_000,
});

export const Route = createFileRoute("/videos")({
  loader: ({ context }) => context.queryClient.ensureQueryData(videosQueryOptions),
  component: VideosPage,
  head: () => ({
    meta: [
      { title: "VeggieDoor Videos — Farms, Harvests & Doorstep Delivery" },
      {
        name: "description",
        content:
          "Meet the farmers, watch harvest mornings, and follow the journey from field to doorstep in the VeggieDoor video gallery.",
      },
      { property: "og:title", content: "VeggieDoor Videos — Farms, Harvests & Doorstep Delivery" },
      {
        property: "og:description",
        content:
          "Meet the farmers, watch harvest mornings, and follow the journey from field to doorstep in the VeggieDoor video gallery.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.veggiedoor.com/videos" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://www.veggiedoor.com/videos" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "VeggieDoor Videos",
          url: "https://www.veggiedoor.com/videos",
          description:
            "Curated videos showcasing VeggieDoor farms, harvests, packing standards, and delivery experience.",
        }),
      },
    ],
  }),
});

function VideosPage() {
  const { data: videos } = useSuspenseQuery(videosQueryOptions);
  const [category, setCategory] = useState<string>("all");
  const [tag, setTag] = useState<string>("all");

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const v of videos) if (v.category) set.add(v.category);
    return ["all", ...Array.from(set).sort()];
  }, [videos]);

  const tags = useMemo(() => {
    const set = new Set<string>();
    for (const v of videos) for (const t of v.tags ?? []) set.add(t);
    return ["all", ...Array.from(set).sort()];
  }, [videos]);

  const filtered = useMemo(() => {
    return videos.filter((v) => {
      const cOK = category === "all" || v.category === category;
      const tOK = tag === "all" || (v.tags ?? []).includes(tag);
      return cOK && tOK;
    });
  }, [videos, category, tag]);

  const featured = filtered.find((v) => v.is_featured) ?? filtered[0];
  const grid = featured ? filtered.filter((v) => v.id !== featured.id) : filtered;

  return (
    <PageShell
      eyebrow="Video gallery"
      title="Fields, harvests and doorstep stories"
      description="A behind-the-scenes look at how fresh produce moves from our partner farms to your kitchen."
    >
      {/* Filters */}
      <div className="mb-8 flex flex-wrap items-center gap-3 text-sm">
        <div className="inline-flex items-center gap-2 text-muted-foreground">
          <Filter className="size-4" /> Filter
        </div>
        <FilterChips
          label="Category"
          value={category}
          options={categories}
          onChange={setCategory}
        />
        <FilterChips label="Tag" value={tag} options={tags} onChange={setTag} />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border/60 bg-card/40 p-12 text-center text-muted-foreground">
          No videos match the current filters yet.
        </div>
      ) : (
        <>
          {featured && <FeaturedCard video={featured} />}
          {grid.length > 0 && (
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {grid.map((v) => (
                <VideoCard key={v.id} video={v} />
              ))}
            </div>
          )}
        </>
      )}
    </PageShell>
  );
}

function FilterChips({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={label}>
      {options.map((opt) => {
        const active = opt === value;
        return (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition ${
              active
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            {opt === "all" ? `All ${label.toLowerCase()}` : opt}
          </button>
        );
      })}
    </div>
  );
}

function thumb(v: DbVideo) {
  return v.thumbnail_url || youtubeThumbnail(v.video_id);
}

/** YouTube only guarantees `hqdefault` for some uploads; fall back through the
 *  smaller renditions before giving up on a broken image. */
function VideoThumb({ video, className }: { video: DbVideo; className?: string }) {
  const [step, setStep] = useState(0);
  const candidates = useMemo(() => {
    const list = [thumb(video)];
    if (video.video_id) {
      list.push(`https://i.ytimg.com/vi/${encodeURIComponent(video.video_id)}/mqdefault.jpg`);
      list.push(`https://i.ytimg.com/vi/${encodeURIComponent(video.video_id)}/default.jpg`);
    }
    return list.filter(Boolean) as string[];
  }, [video]);
  const src = candidates[Math.min(step, candidates.length - 1)];
  if (step >= candidates.length) {
    return <div className={`${className ?? ""} bg-muted`} aria-hidden />;
  }
  return (
    <img
      src={src}
      alt={video.title}
      loading="lazy"
      onError={() => setStep((s) => s + 1)}
      className={className}
    />
  );
}

function FeaturedCard({ video }: { video: DbVideo }) {
  return (
    <Link
      to="/videos/$slug"
      params={{ slug: video.slug }}
      className="group relative block overflow-hidden rounded-3xl border border-border/60 bg-card shadow-sm transition hover:shadow-xl"
    >
      <div className="grid gap-0 md:grid-cols-[1.4fr,1fr]">
        <div className="relative aspect-[16/9] w-full overflow-hidden md:aspect-auto">
          <VideoThumb
            video={video}
            className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 grid place-items-center bg-black/20">
            <PlayCircle className="size-16 text-white drop-shadow-lg transition group-hover:scale-110" />
          </div>
        </div>
        <div className="flex flex-col justify-center gap-3 p-6 md:p-10">
          <span className="w-fit rounded-full bg-primary/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
            Featured{video.category ? ` · ${video.category}` : ""}
          </span>
          <h2 className="font-serif text-3xl leading-tight md:text-4xl">{video.title}</h2>
          {video.description && (
            <p className="line-clamp-3 text-sm text-muted-foreground md:text-base">
              {video.description}
            </p>
          )}
          <span className="mt-2 text-xs font-semibold uppercase tracking-wider text-primary">
            Watch the story →
          </span>
        </div>
      </div>
    </Link>
  );
}

function VideoCard({ video }: { video: DbVideo }) {
  return (
    <Link
      to="/videos/$slug"
      params={{ slug: video.slug }}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-card transition hover:shadow-lg"
    >
      <div className="relative aspect-video overflow-hidden">
        <VideoThumb
          video={video}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.05]"
        />
        <div className="absolute inset-0 grid place-items-center bg-black/10 opacity-0 transition group-hover:opacity-100">
          <PlayCircle className="size-12 text-white drop-shadow-lg" />
        </div>
        {video.category && (
          <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur">
            {video.category}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="line-clamp-2 font-semibold leading-tight">{video.title}</h3>
        {video.description && (
          <p className="line-clamp-2 text-xs text-muted-foreground">{video.description}</p>
        )}
        {(video.tags ?? []).length > 0 && (
          <div className="mt-auto flex flex-wrap gap-1 pt-1">
            {video.tags.slice(0, 3).map((t) => (
              <span
                key={t}
                className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground"
              >
                #{t}
              </span>
            ))}
          </div>
        )}
      </div>
    </Link>
  );
}
