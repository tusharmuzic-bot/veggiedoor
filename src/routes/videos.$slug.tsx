import { SITE_URL } from "@/lib/seo-head";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import {
  getPublicVideo,
  toIsoDuration,
  youtubeEmbedUrl,
  youtubeThumbnail,
  youtubeWatchUrl,
  type DbVideo,
} from "@/lib/videos.functions";

const videoQueryOptions = (slug: string) =>
  queryOptions({
    queryKey: ["public-video", slug],
    queryFn: () => getPublicVideo({ data: { slug } }),
    staleTime: 60_000,
  });

export const Route = createFileRoute("/videos/$slug")({
  loader: async ({ context, params }) => {
    const video = await context.queryClient.ensureQueryData(videoQueryOptions(params.slug));
    if (!video) throw notFound();
    return video;
  },
  head: ({ loaderData, params }) => {
    const v = loaderData as DbVideo | undefined;
    const url = `${SITE_URL}/videos/${params.slug}`;
    if (!v) {
      return {
        meta: [{ title: "Video · VeggieDoor" }, { name: "robots", content: "noindex" }],
      };
    }
    const title = v.seo_title || `${v.title} · VeggieDoor`;
    const description =
      v.seo_description ||
      v.description ||
      `Watch ${v.title} on VeggieDoor — farm-to-doorstep stories.`;
    const image = v.og_image_url || v.thumbnail_url || youtubeThumbnail(v.video_id);
    const iso = toIsoDuration(v.duration_seconds);
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:image", content: image },
        { property: "og:type", content: "video.other" },
        { property: "og:url", content: url },
        { property: "og:video", content: youtubeWatchUrl(v.video_id) },
        { name: "twitter:card", content: "player" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: image },
        { name: "twitter:player", content: youtubeEmbedUrl(v.video_id) },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "VideoObject",
            name: v.title,
            description,
            thumbnailUrl: [image],
            uploadDate: v.upload_date || v.published_at || v.created_at,
            ...(iso ? { duration: iso } : {}),
            embedUrl: youtubeEmbedUrl(v.video_id),
            contentUrl: youtubeWatchUrl(v.video_id),
            publisher: {
              "@type": "Organization",
              name: "VeggieDoor",
              logo: {
                "@type": "ImageObject",
                url: `${SITE_URL}/favicon.png`,
              },
            },
            ...(v.category ? { genre: v.category } : {}),
            ...(v.tags?.length ? { keywords: v.tags.join(", ") } : {}),
          }),
        },
      ],
    };
  },
  component: VideoDetail,
});

function VideoDetail() {
  const { data } = useSuspenseQuery(videoQueryOptions(Route.useParams().slug));
  const v = data!;
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 md:py-16">
      <Link
        to="/videos"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> All videos
      </Link>
      <div className="overflow-hidden rounded-3xl border border-border/60 bg-black shadow-xl">
        <div className="relative aspect-video">
          <iframe
            src={`${youtubeEmbedUrl(v.video_id)}?rel=0`}
            title={v.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            loading="lazy"
            className="absolute inset-0 h-full w-full"
          />
        </div>
      </div>
      <header className="mt-8">
        {v.category && (
          <span className="rounded-full bg-primary/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
            {v.category}
          </span>
        )}
        <h1 className="mt-3 font-serif text-3xl leading-tight md:text-5xl">{v.title}</h1>
        {v.description && (
          <p className="mt-4 max-w-3xl text-base text-muted-foreground md:text-lg">
            {v.description}
          </p>
        )}
        {(v.tags ?? []).length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            {v.tags.map((t) => (
              <span
                key={t}
                className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground"
              >
                #{t}
              </span>
            ))}
          </div>
        )}
      </header>
    </div>
  );
}
