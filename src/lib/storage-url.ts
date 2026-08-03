import { supabase } from "@/integrations/supabase/client";

/**
 * Resolves a Supabase Storage object to a usable URL. Tries the public
 * URL first (cheap, CDN-cached) and falls back to a signed URL if the
 * bucket is private. Signed URLs are cached in memory until close to
 * their expiry so repeat renders don't re-sign.
 */
type CacheEntry = { url: string; expiresAt: number };
const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<string>>();
const SIGN_TTL_SEC = 60 * 60; // 1h
const REFRESH_LEAD_MS = 5 * 60 * 1000; // refresh 5m before expiry

function key(bucket: string, path: string): string {
  return `${bucket}::${path}`;
}

export async function resolveSignedUrl(bucket: string, path: string): Promise<string> {
  const k = key(bucket, path);
  const hit = cache.get(k);
  if (hit && hit.expiresAt - Date.now() > REFRESH_LEAD_MS) return hit.url;
  const existing = inflight.get(k);
  if (existing) return existing;
  const p = supabase.storage
    .from(bucket)
    .createSignedUrl(path, SIGN_TTL_SEC)
    .then(({ data, error }) => {
      inflight.delete(k);
      if (error || !data) throw error ?? new Error("Sign failed");
      cache.set(k, { url: data.signedUrl, expiresAt: Date.now() + SIGN_TTL_SEC * 1000 });
      return data.signedUrl;
    });
  inflight.set(k, p);
  return p;
}

/** Force-invalidate a cached signed URL (e.g. after bucket policy change). */
export function invalidateSignedUrl(bucket: string, path: string): void {
  cache.delete(key(bucket, path));
  inflight.delete(key(bucket, path));
}

/** Clear every cached signed URL. */
export function clearSignedUrlCache(): void {
  cache.clear();
  inflight.clear();
}

/** Re-sign a batch of storage objects. Returns per-item outcome so callers
 *  can render success/failure counts in a bulk-action toast. */
export async function resignBatch(
  items: Array<{ bucket: string; path: string }>,
): Promise<Array<{ bucket: string; path: string; ok: boolean; url?: string; error?: string }>> {
  return Promise.all(
    items.map(async (it) => {
      invalidateSignedUrl(it.bucket, it.path);
      try {
        const url = await resolveSignedUrl(it.bucket, it.path);
        return { ...it, ok: true, url };
      } catch (e) {
        return { ...it, ok: false, error: e instanceof Error ? e.message : String(e) };
      }
    }),
  );
}

/** Returns the public URL immediately. Callers should also register an
 *  onError fallback that calls `resolveSignedUrl` when the CDN 400s. */
export function publicUrl(bucket: string, path: string): string {
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

/** Parse a Supabase public/sign URL back to its bucket + object path, or
 *  return null if the URL is not a Supabase Storage URL we can re-sign. */
export function parseStorageUrl(url: string): { bucket: string; path: string } | null {
  try {
    const u = new URL(url);
    // /storage/v1/object/(public|sign)/<bucket>/<path...>
    const m = u.pathname.match(/\/storage\/v1\/object\/(?:public|sign)\/([^/]+)\/(.+)$/);
    if (!m) return null;
    return { bucket: decodeURIComponent(m[1]), path: decodeURIComponent(m[2].split("?")[0]) };
  } catch {
    return null;
  }
}
