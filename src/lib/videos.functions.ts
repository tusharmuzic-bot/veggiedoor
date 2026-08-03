// Public video reader — server-side fetch of published videos via the
// publishable server client, scoped by the "Anyone views published videos"
// RLS policy. Admin CRUD uses the browser client directly (RLS gates it
// to admin/super_admin), so this file only exposes the public surface.
import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type DbVideo = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category: string | null;
  tags: string[];
  provider: string;
  video_id: string;
  video_url: string | null;
  thumbnail_url: string | null;
  duration_seconds: number | null;
  display_order: number;
  is_featured: boolean;
  is_published: boolean;
  published_at: string | null;
  seo_title: string | null;
  seo_description: string | null;
  og_image_url: string | null;
  upload_date: string | null;
  created_at: string;
  updated_at: string;
};

function makeClient() {
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        // New-format sb_publishable_ keys aren't JWTs; strip default bearer.
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export const listPublicVideos = createServerFn({ method: "GET" }).handler(
  async (): Promise<DbVideo[]> => {
    const sb = makeClient();
    const { data, error } = await sb
      .from("videos" as never)
      .select("*")
      .eq("is_published", true)
      .order("display_order", { ascending: true });
    if (error) throw error;
    return (data ?? []) as unknown as DbVideo[];
  },
);

export const getPublicVideo = createServerFn({ method: "GET" })
  .inputValidator((data: { slug: string }) => data)
  .handler(async ({ data }): Promise<DbVideo | null> => {
    const sb = makeClient();
    const { data: row, error } = await sb
      .from("videos" as never)
      .select("*")
      .eq("slug", data.slug)
      .eq("is_published", true)
      .maybeSingle();
    if (error) throw error;
    return (row ?? null) as unknown as DbVideo | null;
  });

/** YouTube ISO 8601 duration → seconds is stored separately; helper renders
 *  a `PT#M#S` string for VideoObject schema. */
export function toIsoDuration(seconds: number | null | undefined): string | null {
  if (!seconds || seconds <= 0) return null;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `PT${m}M${s}S`;
}

export function youtubeEmbedUrl(videoId: string): string {
  return `https://www.youtube.com/embed/${encodeURIComponent(videoId)}`;
}

export function youtubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
}

export function youtubeThumbnail(videoId: string): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`;
}

/** Extract a YouTube video ID from a full watch URL, short URL, or bare ID.
 *  Used by the admin form so editors can paste any YouTube link. */
export function parseYouTubeId(input: string): string | null {
  const v = input.trim();
  if (!v) return null;
  // Bare ID (11 chars, safe alphabet)
  if (/^[A-Za-z0-9_-]{11}$/.test(v)) return v;
  try {
    const u = new URL(v);
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.replace(/^\//, "");
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (u.hostname.includes("youtube.com")) {
      const id = u.searchParams.get("v");
      if (id && /^[A-Za-z0-9_-]{11}$/.test(id)) return id;
      const m = u.pathname.match(/\/(?:embed|shorts)\/([A-Za-z0-9_-]{11})/);
      if (m) return m[1];
    }
  } catch {
    /* fall through */
  }
  return null;
}
