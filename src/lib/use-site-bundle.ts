import { useSuspenseQuery } from "@tanstack/react-query";
import { siteBundleQueryOptions } from "@/lib/public-shop-queries";
import type { DbNavItem } from "@/lib/site-content.functions";

export function useSiteBundle() {
  return useSuspenseQuery(siteBundleQueryOptions).data;
}

export function useNavMenu(key: string): DbNavItem[] {
  const bundle = useSiteBundle();
  return bundle.menus[key] ?? [];
}

export function useSiteContent<T = unknown>(key: string, fallback?: T): T {
  const bundle = useSiteBundle();
  return (bundle.content[key] as T) ?? (fallback as T);
}

/**
 * Full brand / contact / social / business / SEO settings model. Every
 * field is optional so partial rows in `site_settings.general` are safe.
 * Storefront components should destructure with sensible fallbacks rather
 * than assuming a field is present.
 */
export type SiteSettings = {
  // Brand
  brand_name?: string;
  brand_tagline?: string;
  brand_description?: string;
  // Contact
  support_email?: string;
  partnerships_email?: string;
  support_phone?: string;
  whatsapp?: string;
  address?: string;
  business_hours?: string;
  google_maps_url?: string;
  // Social
  instagram?: string;
  facebook?: string;
  twitter?: string;
  x_twitter?: string;
  threads?: string;
  linkedin?: string;
  youtube?: string;
  pinterest?: string;
  telegram?: string;
  snapchat?: string;
  // Business / footer
  copyright?: string;
  footer_tagline?: string;
  // Logo / brand image
  logo_url?: string;
  logo_url_dark?: string;
  logo_alt?: string;
  // SEO defaults (fallbacks applied by SiteSeoHandler)
  seo_default_title?: string;
  seo_title_suffix?: string;
  seo_default_description?: string;
  seo_default_og_image?: string;
  seo_default_twitter_card?: string;
  seo_canonical_base?: string;
  // Commerce
  delivery_fee?: number;
  free_delivery_min?: number;
  tax_rate?: number;
  min_order_value?: number;
  delivery_radius_km?: number;
  // Homepage / hero
  hero_headline?: string;
  hero_subtitle?: string;
  announcement?: string;
  hero_video_url?: string;
  hero_video_url_mobile?: string;
  hero_video_url_webm?: string;
  hero_video_hls_url?: string;
  hero_video_enabled?: boolean;
  hero_poster_url?: string;
  hero_poster_overrides?: string;
  hero_overlay_opacity?: number;
};

/** Read merged site_settings (currently the `general` row). */
export function useSiteSettings(): SiteSettings {
  const bundle = useSiteBundle();
  return (bundle.settings?.general as SiteSettings) ?? {};
}
