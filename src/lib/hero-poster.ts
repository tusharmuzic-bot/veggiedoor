/**
 * CMS-driven hero poster resolution.
 *
 * Admins can set a single global poster (`hero_poster_url`) plus optional
 * per-route overrides in `hero_poster_overrides`, stored as newline separated
 * `route = image-url` pairs (e.g. `/shop = https://cdn/shop-hero.jpg`).
 * The most specific matching route wins, then the global poster, then the
 * bundled fallback image passed by the caller.
 */
export function parsePosterOverrides(raw?: string): Array<{ route: string; url: string }> {
  if (!raw) return [];
  return raw
    .split(/[\n,]/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const i = line.indexOf("=");
      if (i === -1) return null;
      const route = line.slice(0, i).trim();
      const url = line.slice(i + 1).trim();
      if (!route || !url) return null;
      return { route: route.startsWith("/") ? route : `/${route}`, url };
    })
    .filter((v): v is { route: string; url: string } => !!v);
}

export function resolveHeroPoster(
  settings: { hero_poster_url?: string; hero_poster_overrides?: string },
  pathname: string,
  fallback?: string,
): string | undefined {
  const overrides = parsePosterOverrides(settings.hero_poster_overrides);
  const match = overrides
    .filter((o) => pathname === o.route || pathname.startsWith(`${o.route}/`))
    .sort((a, b) => b.route.length - a.route.length)[0];
  return match?.url || settings.hero_poster_url || fallback;
}
