import { useEffect } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { loadSiteSeo, findRedirect, findPageSeo } from "@/lib/site-seo";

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

      // 2) Per-page SEO overrides
      const seo = findPageSeo(path);
      if (!seo) { removeInjected(); return; }

      if (seo.title) document.title = seo.title;
      setMeta("name", "description", seo.description);
      setMeta("name", "robots", seo.robots);
      setMeta("property", "og:title", seo.og_title ?? seo.title);
      setMeta("property", "og:description", seo.og_description ?? seo.description);
      setMeta("property", "og:image", seo.og_image_url);
      setMeta("name", "twitter:card", seo.twitter_card);
      setMeta("name", "twitter:title", seo.og_title ?? seo.title);
      setMeta("name", "twitter:description", seo.og_description ?? seo.description);
      setMeta("name", "twitter:image", seo.og_image_url);
      setCanonical(seo.canonical_url);
      setSchema(seo.schema_json);
    });
    return () => { cancelled = true; };
  }, [path, nav]);

  return null;
}

const MARK = "data-veggiedoor-seo";

function removeInjected() {
  document.querySelectorAll(`[${MARK}]`).forEach(el => el.remove());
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
  document.querySelectorAll(`script[${MARK}="schema"]`).forEach(el => el.remove());
  if (!schema) return;
  const s = document.createElement("script");
  s.type = "application/ld+json";
  s.setAttribute(MARK, "schema");
  s.textContent = typeof schema === "string" ? schema : JSON.stringify(schema);
  document.head.appendChild(s);
}