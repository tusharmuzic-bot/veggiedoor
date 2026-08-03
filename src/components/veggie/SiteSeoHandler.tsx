import { useEffect } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { loadSiteSeo, findRedirect, findPageSeo, applyDraft } from "@/lib/site-seo";
import { useSiteSettings } from "@/lib/use-site-bundle";
import { usePreviewMode } from "@/lib/use-preview";
import { useAdminRoles } from "@/hooks/use-admin-roles";
import { isRenderableJsonLd } from "@/lib/seo-validate";
import { ackPropagation } from "@/lib/propagation-metrics";

/**
 * Client-side site-wide handler that:
 *  - Redirects the browser when the current path matches a row in `redirects`.
 *  - Applies per-page SEO overrides (title, meta description, og/twitter, canonical, robots,
 *    JSON-LD schema) from the `page_seo` table on top of the route's default head tags.
 *
 * Kept out of `beforeLoad` so we don't gate every navigation on a network call.
 */
export function SiteSeoHandler() {
  const loc = useLocation();
  const nav = useNavigate();
  const path = loc.pathname;
  const settings = useSiteSettings();
  const previewOn = usePreviewMode();
  const { roles } = useAdminRoles();
  const isAdmin = roles.includes("admin") || roles.includes("super_admin");
  const useDrafts = previewOn && isAdmin;

  useEffect(() => {
    let cancelled = false;
    loadSiteSeo().then(() => {
      if (cancelled) return;

      // 1) Redirects
      const r = findRedirect(path);
      if (r) {
        // External URL → hard navigate; internal → router navigate.
        if (/^https?:\/\//i.test(r.to_path)) window.location.replace(r.to_path);
        else nav({ to: r.to_path as never, replace: true });
        return;
      }

      // 2) Merge site-wide SEO defaults from CMS settings with per-page overrides.
      const raw = findPageSeo(path);
      const seo = raw && useDrafts ? applyDraft(raw) : raw;
      // Fire-and-forget ack: any change we can now render counts as
      // propagated for the metrics dashboard.
      if (raw) void ackPropagation("page_seo", raw.path);
      const suffix = settings.seo_title_suffix?.trim() || "";
      const defTitle = settings.seo_default_title?.trim();
      const defDesc = settings.seo_default_description?.trim();
      const defImg = settings.seo_default_og_image?.trim();
      const defCard = settings.seo_default_twitter_card?.trim() || "summary_large_image";
      const base = (settings.seo_canonical_base?.trim() || "").replace(/\/$/, "");

      const title = seo?.title || defTitle;
      const finalTitle =
        title && suffix && !title.includes(suffix) ? `${title} — ${suffix}` : title;
      const description = seo?.description || defDesc;
      const ogImage = seo?.og_image_url || defImg;
      const canonical = seo?.canonical_url || (base ? `${base}${path}` : null);

      if (!seo && !defTitle && !defDesc && !defImg && !base) {
        removeInjected();
        return;
      }

      if (finalTitle) document.title = finalTitle;
      setMeta("name", "description", description);
      setMeta("name", "robots", seo?.robots);
      setMeta("property", "og:title", seo?.og_title ?? finalTitle);
      setMeta("property", "og:description", seo?.og_description ?? description);
      setMeta("property", "og:image", ogImage);
      setMeta("property", "og:url", canonical);
      setMeta("name", "twitter:card", seo?.twitter_card ?? defCard);
      setMeta("name", "twitter:title", seo?.og_title ?? finalTitle);
      setMeta("name", "twitter:description", seo?.og_description ?? description);
      setMeta("name", "twitter:image", ogImage);
      setCanonical(canonical);
      setSchema(seo?.schema_json);
    });
    return () => {
      cancelled = true;
    };
  }, [
    path,
    nav,
    useDrafts,
    settings.seo_default_title,
    settings.seo_title_suffix,
    settings.seo_default_description,
    settings.seo_default_og_image,
    settings.seo_default_twitter_card,
    settings.seo_canonical_base,
  ]);

  // Ack settings propagation when the settings bundle actually changes.
  useEffect(() => {
    void ackPropagation("site_settings", "general");
  }, [settings]);

  return null;
}

const MARK = "data-veggiedoor-seo";

function removeInjected() {
  document.querySelectorAll(`[${MARK}]`).forEach((el) => el.remove());
}

function setMeta(attr: "name" | "property", key: string, value: string | null | undefined) {
  if (!value) return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    el.setAttribute(MARK, "1");
    document.head.appendChild(el);
  }
  el.setAttribute("content", value);
}

function setCanonical(href: string | null | undefined) {
  if (!href) return;
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "canonical");
    el.setAttribute(MARK, "1");
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

function setSchema(schema: unknown) {
  document.querySelectorAll(`script[${MARK}="schema"]`).forEach((el) => el.remove());
  if (!schema) return;
  if (!isRenderableJsonLd(schema)) {
    if (typeof console !== "undefined")
      console.warn("[SiteSeoHandler] skipping invalid JSON-LD", schema);
    return;
  }
  const s = document.createElement("script");
  s.type = "application/ld+json";
  s.setAttribute(MARK, "schema");
  s.textContent = typeof schema === "string" ? schema : JSON.stringify(schema);
  document.head.appendChild(s);
}
