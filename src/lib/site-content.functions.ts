// Public CMS content readers — homepage sections, testimonials, FAQs,
// offers, nav menus, footer copy, and legal pages. Uses the publishable
// server client (no user session) and relies on the anon-scoped SELECT
// policies added in the Phase 2 migration.
import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type DbHomepageSection = Database["public"]["Tables"]["homepage_sections"]["Row"];
export type DbSiteContent = Database["public"]["Tables"]["site_content"]["Row"];
export type DbTestimonial = Database["public"]["Tables"]["testimonials"]["Row"];
export type DbFaq = Database["public"]["Tables"]["faqs"]["Row"];
export type DbOffer = Database["public"]["Tables"]["offers"]["Row"];
export type DbNavMenu = Database["public"]["Tables"]["nav_menus"]["Row"];
export type DbNavItem = Database["public"]["Tables"]["nav_items"]["Row"];
export type DbLegalPage = Database["public"]["Tables"]["legal_pages"]["Row"];
export type DbSiteSetting = Database["public"]["Tables"]["site_settings"]["Row"];
export type DbAnnouncement = Database["public"]["Tables"]["announcement_bar"]["Row"];

export type SiteBundle = {
  sections: DbHomepageSection[];
  content: Record<string, DbSiteContent["value"]>;
  testimonials: DbTestimonial[];
  faqs: DbFaq[];
  offers: DbOffer[];
  menus: Record<string, DbNavItem[]>;
  legalIndex: Pick<DbLegalPage, "slug" | "title" | "summary" | "updated_at">[];
  settings: Record<string, DbSiteSetting["value"]>;
  announcements: DbAnnouncement[];
};

function makeClient() {
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

// Public, user-agnostic data: reuse it across requests in the same server
// instance for a short window so every page view doesn't wait on a dozen
// database round trips. Admin edits appear within PUBLIC_TTL_MS.
let cachedSiteBundle: { at: number; value: Promise<SiteBundle> } | undefined;
const PUBLIC_TTL_MS = 20_000;

export const getSiteBundle = createServerFn({ method: "GET" }).handler(
  async (): Promise<SiteBundle> => {
    if (cachedSiteBundle && Date.now() - cachedSiteBundle.at < PUBLIC_TTL_MS) return cachedSiteBundle.value;
    const value = loadSiteBundle();
    cachedSiteBundle = { at: Date.now(), value };
    value.catch(() => {
      if (cachedSiteBundle?.value === value) cachedSiteBundle = undefined;
    });
    return value;
  },
);

async function loadSiteBundle(): Promise<SiteBundle> {
    const sb = makeClient();
    const [
      sectionsRes,
      contentRes,
      testimonialsRes,
      faqsRes,
      offersRes,
      menusRes,
      itemsRes,
      legalRes,
      settingsRes,
      announcementsRes,
    ] = await Promise.all([
      sb.from("homepage_sections").select("*").eq("is_active", true).order("display_order"),
      sb.from("site_content").select("*"),
      sb.from("testimonials").select("*").eq("is_active", true).order("display_order"),
      sb.from("faqs").select("*").eq("is_active", true).order("display_order"),
      sb.from("offers").select("*").eq("is_active", true).order("display_order"),
      sb.from("nav_menus").select("*"),
      sb.from("nav_items").select("*").eq("is_active", true).order("display_order"),
      sb
        .from("legal_pages")
        .select("slug,title,summary,updated_at")
        .eq("is_published", true)
        .order("title"),
      sb.from("site_settings").select("key,value").eq("is_public", true),
      sb.from("announcement_bar").select("*").eq("active", true).order("priority", { ascending: false }).limit(10),
    ]);
    const err =
      sectionsRes.error ||
      contentRes.error ||
      testimonialsRes.error ||
      faqsRes.error ||
      offersRes.error ||
      menusRes.error ||
      itemsRes.error ||
      legalRes.error ||
      settingsRes.error ||
      announcementsRes.error;
    if (err) throw err;

    const content: Record<string, DbSiteContent["value"]> = {};
    for (const row of contentRes.data ?? []) content[row.key] = row.value;

    const settings: Record<string, DbSiteSetting["value"]> = {};
    for (const row of settingsRes.data ?? []) settings[row.key] = row.value;

    const menuById = new Map((menusRes.data ?? []).map((m) => [m.id, m.key]));
    const menus: Record<string, DbNavItem[]> = {};
    for (const item of itemsRes.data ?? []) {
      const key = menuById.get(item.menu_id);
      if (!key) continue;
      (menus[key] ??= []).push(item);
    }

    return {
      sections: sectionsRes.data ?? [],
      content,
      testimonials: testimonialsRes.data ?? [],
      faqs: faqsRes.data ?? [],
      offers: offersRes.data ?? [],
      menus,
      legalIndex: legalRes.data ?? [],
      settings,
      announcements: announcementsRes.data ?? [],
    };
}

export const getLegalPage = createServerFn({ method: "GET" })
  .inputValidator((data: { slug: string }) => data)
  .handler(async ({ data }): Promise<DbLegalPage | null> => {
    const sb = makeClient();
    const { data: row, error } = await sb
      .from("legal_pages")
      .select("*")
      .eq("slug", data.slug)
      .eq("is_published", true)
      .maybeSingle();
    if (error) throw error;
    return row;
  });
