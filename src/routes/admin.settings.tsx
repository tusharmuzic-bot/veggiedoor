import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  Loader2,
  Save,
  Volume2,
  VolumeX,
  Bell,
  MessageSquare,
  Play,
  Vibrate,
  Sparkles,
  RefreshCw,
  Rocket,
  Eye,
  EyeOff,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Download,
  Layout,
} from "lucide-react";
import Footer2Demo from "@/components/ui/footer-v2/demo";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  useSfxPrefs,
  setSfxEnabled,
  setSfxVolume,
  setSfxReducedMotion,
  setSfxHaptics,
  setSfxAction,
  setSfxCustomUrl,
  playSfx,
  type SfxName,
} from "@/lib/sfx";
import { logAdminAction } from "@/lib/admin-audit";
import { markSaved } from "@/lib/propagation-metrics";

// Debounced audit helper so dragging the volume slider doesn't spam the log.
const auditTimers = new Map<string, ReturnType<typeof setTimeout>>();
function auditSfx(action: string, before: unknown, after: unknown, delay = 400) {
  const key = action;
  const existing = auditTimers.get(key);
  if (existing) clearTimeout(existing);
  auditTimers.set(
    key,
    setTimeout(() => {
      void logAdminAction(`sound.${action}`, "settings", null, { before, after });
      auditTimers.delete(key);
    }, delay),
  );
}
import { Upload, Trash2 } from "lucide-react";
import {
  useNotifPrefs,
  setChannelEnabled,
  SOURCE_LABELS,
  type NotifSource,
} from "@/lib/notif-prefs";
import { vibrate, useHapticSettings, saveHapticSettings, type HapticSettings } from "@/lib/haptics";
import { HeroPreviewPanel } from "@/components/veggie/HeroPreviewPanel";
import { uploadHeroVideo, type HeroUploadProgress } from "@/lib/hero-video-upload";
import { broadcastCmsChange } from "@/lib/realtime-cache";
import { ImageUpload } from "@/components/veggie/ImageUpload";

export const Route = createFileRoute("/admin/settings")({ component: AdminSettings });

type Settings = {
  brand_name?: string;
  support_email?: string;
  support_phone?: string;
  whatsapp?: string;
  address?: string;
  business_hours?: string;
  instagram?: string;
  facebook?: string;
  twitter?: string;
  delivery_fee?: number;
  free_delivery_min?: number;
  tax_rate?: number;
  hero_headline?: string;
  hero_subtitle?: string;
  announcement?: string;
  min_order_value?: number;
  delivery_radius_km?: number;
  hero_video_url?: string;
  hero_video_url_mobile?: string;
  hero_video_hls_url?: string;
  hero_video_enabled?: boolean;
  hero_poster_url?: string;
  hero_poster_overrides?: string;
  hero_overlay_opacity?: number;
  // Brand extras
  brand_tagline?: string;
  brand_description?: string;
  // Contact extras
  partnerships_email?: string;
  google_maps_url?: string;
  // Extra social platforms
  threads?: string;
  linkedin?: string;
  youtube?: string;
  x_twitter?: string;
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
  // SEO defaults
  seo_default_title?: string;
  seo_title_suffix?: string;
  seo_default_description?: string;
  seo_default_og_image?: string;
  seo_default_twitter_card?: string;
  seo_canonical_base?: string;
  // Email Template (EN)
  email_invoice_title?: string;
  email_invoice_body?: string;
  email_invoice_button_text?: string;
  // Email Template (HI)
  email_invoice_title_hi?: string;
  email_invoice_body_hi?: string;
  email_invoice_button_text_hi?: string;
  
  email_invoice_show_summary?: boolean;
  email_invoice_preview_order_id?: string;
  email_invoice_preview_lang?: "en" | "hi";
  // CMS editable company info for invoice
  brand_gstin?: string;
  brand_website?: string;
  // Newsletter Templates
  email_newsletter_verify_title?: string;
  email_newsletter_verify_body?: string;
  email_newsletter_welcome_title?: string;
  email_newsletter_welcome_body?: string;
};

function AdminSettings() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("site_settings" as never)
        .select("key, value, is_public, updated_at");
      if (error) throw error;
      const rows =
        (data as unknown as {
          key: string;
          value: unknown;
          is_public: boolean;
          updated_at: string;
        }[]) ?? [];
      const merged: Settings = {};
      rows.forEach((r) => Object.assign(merged, r.value as object));
      return { merged, rows };
    },
  });

  const [form, setForm] = useState<Settings>({});
  useEffect(() => {
    if (q.data) setForm(q.data.merged);
  }, [q.data]);

  // Post-save confirmation shown at the top of the panel. Re-fetches the
  // stored row after every save/publish so the admin can see whether the
  // change is actually visible to anonymous visitors right now, based on the
  // authoritative is_public flag and updated_at timestamp from the DB.
  type Confirmation = {
    kind: "save" | "publish-hero";
    is_public: boolean;
    updated_at: string;
    hero_enabled?: boolean;
    hero_url?: string | null;
    hero_poster?: string | null;
  };
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  // Structured error state shown when a save/publish/resync fails to reach
  // the database or fails to propagate to the storefront. Includes the raw
  // Supabase error (code, hint, details) so the admin can act on RLS,
  // permission, or network problems immediately.
  type SaveError = {
    kind: "save" | "publish-hero" | "resync";
    message: string;
    code?: string | null;
    hint?: string | null;
    details?: string | null;
    at: string;
  };
  const [saveError, setSaveError] = useState<SaveError | null>(null);
  function captureError(kind: SaveError["kind"], e: unknown) {
    const err = e as
      | { message?: string; code?: string; hint?: string; details?: string }
      | Error
      | null;
    setSaveError({
      kind,
      message: (err && "message" in err && err.message) || String(e) || "Unknown error",
      code: (err && "code" in err && err.code) || null,
      hint: (err && "hint" in err && err.hint) || null,
      details: (err && "details" in err && err.details) || null,
      at: new Date().toISOString(),
    });
  }

  // Force resync: re-broadcasts on the CMS BroadcastChannel, invalidates
  // storefront query keys, and then polls the public site_settings row via
  // the anon-scoped Data API until updated_at matches the last DB write. If
  // the anon read fails or returns a stale row, we surface the exact error
  // in the error panel so RLS/is_public misconfigurations are obvious.
  const [resyncing, setResyncing] = useState(false);
  async function forceResync() {
    setResyncing(true);
    setSaveError(null);
    try {
      // 1. Fetch the current DB truth as the signed-in admin.
      const { data: truth, error: truthErr } = await supabase
        .from("site_settings" as never)
        .select("value, is_public, updated_at")
        .eq("key", "general")
        .maybeSingle();
      if (truthErr) throw truthErr;
      if (!truth) throw new Error("No 'general' settings row exists yet — save once first.");
      const truthRow = truth as unknown as {
        value: Settings;
        is_public: boolean;
        updated_at: string;
      };

      // 2. Re-broadcast + invalidate every storefront cache key that could
      // hold stale settings/bundle/catalog data.
      for (const table of [
        "site_settings",
        "homepage_sections",
        "site_content",
        "announcement_bar",
      ]) {
        broadcastCmsChange({ table, op: "update" });
      }
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["admin-settings"] }),
        qc.invalidateQueries({ queryKey: ["site-settings"] }),
        qc.invalidateQueries({ queryKey: ["site-bundle"] }),
        qc.invalidateQueries({ queryKey: ["public-catalog"] }),
      ]);

      // 3. Poll the row through an anon-visibility check (same query the
      // storefront runs) and confirm updated_at matches.
      const started = Date.now();
      const targetUrl =
        truthRow.value?.hero_video_url || truthRow.value?.hero_video_hls_url || null;
      let live: { updated_at: string; value: Settings; is_public: boolean } | null = null;
      let lastErr: unknown = null;
      while (Date.now() - started < 10_000) {
        const { data, error } = await supabase
          .from("site_settings" as never)
          .select("value, is_public, updated_at")
          .eq("key", "general")
          .eq("is_public", true)
          .maybeSingle();
        if (error) {
          lastErr = error;
          break;
        }
        const row = data as unknown as {
          value: Settings;
          is_public: boolean;
          updated_at: string;
        } | null;
        if (row && row.updated_at === truthRow.updated_at) {
          live = row;
          break;
        }
        await new Promise((r) => setTimeout(r, 500));
      }

      if (!live) {
        if (lastErr) throw lastErr;
        throw new Error(
          truthRow.is_public
            ? "Storefront still shows a stale settings row after 10s. Realtime may be disconnected — check Sync health."
            : "Row is not marked public (is_public=false), so anonymous visitors cannot read it. Save again to publish.",
        );
      }

      const liveUrl = live.value?.hero_video_url || live.value?.hero_video_hls_url || null;
      const heroMatches = !targetUrl || liveUrl === targetUrl;
      setConfirmation({
        kind: "publish-hero",
        is_public: live.is_public,
        updated_at: live.updated_at,
        hero_enabled: !!live.value?.hero_video_enabled,
        hero_url: liveUrl,
        hero_poster: live.value?.hero_poster_url || null,
      });
      toast.success(
        heroMatches
          ? "Resynced — storefront reflects the latest save."
          : "Resynced, but hero URL differs — check the hero section.",
      );
    } catch (e) {
      captureError("resync", e);
      toast.error("Resync failed — see the error panel for details.");
    } finally {
      setResyncing(false);
    }
  }

  async function loadConfirmation(kind: Confirmation["kind"]): Promise<Confirmation | null> {
    const { data, error } = await supabase
      .from("site_settings" as never)
      .select("value, is_public, updated_at")
      .eq("key", "general")
      .maybeSingle();
    if (error || !data) return null;
    const row = data as unknown as { value: Settings; is_public: boolean; updated_at: string };
    return {
      kind,
      is_public: !!row.is_public,
      updated_at: row.updated_at,
      hero_enabled: !!row.value?.hero_video_enabled,
      hero_url: row.value?.hero_video_url || row.value?.hero_video_hls_url || null,
      hero_poster: row.value?.hero_poster_url || null,
    };
  }

  const save = useMutation({
    mutationFn: async (s: Settings) => {
      const before = q.data?.merged;
      const { error } = await supabase
        .from("site_settings" as never)
        .upsert({ key: "general", value: s as never, is_public: true as never } as never, {
          onConflict: "key",
        });
      if (error) throw error;
      void logAdminAction("site_settings.update", "site_settings", "general", { before, after: s });
      void markSaved("site_settings", "general");
    },
    onSuccess: async () => {
      setSaveError(null);
      qc.invalidateQueries({ queryKey: ["admin-settings"] });
      qc.invalidateQueries({ queryKey: ["site-settings"] });
      try {
        new BroadcastChannel("veggiedoor:cms").postMessage({
          table: "site_settings",
          op: "update",
        });
      } catch {
        /* noop */
      }
      const c = await loadConfirmation("save");
      if (c) setConfirmation(c);
      toast.success("Saved");
    },
    onError: (e: Error) => {
      captureError("save", e);
      toast.error(e.message);
    },
  });

  // One-click publish for hero-only fields. Merges over the currently-saved
  // settings so unrelated form edits stay in draft.
  const publishHero = async () => {
    const heroFields: (keyof Settings)[] = [
      "hero_video_url",
      "hero_video_url_mobile",
      "hero_video_hls_url",
      "hero_video_enabled",
      "hero_poster_url",
      "hero_poster_overrides",
      "hero_overlay_opacity",
    ];
    const merged: Settings = { ...(q.data?.merged ?? {}) };
    for (const k of heroFields)
      (merged as Record<string, unknown>)[k] = (form as Record<string, unknown>)[k];
    const { error } = await supabase
      .from("site_settings" as never)
      .upsert({ key: "general", value: merged as never, is_public: true as never } as never, {
        onConflict: "key",
      });
    if (error) {
      captureError("publish-hero", error);
      toast.error(error.message);
      return;
    }
    setSaveError(null);
    // Force cross-tab + storefront invalidation.
    try {
      new BroadcastChannel("veggiedoor:cms").postMessage({ table: "site_settings", op: "update" });
    } catch {
      /* noop */
    }
    qc.invalidateQueries({ queryKey: ["admin-settings"] });
    qc.invalidateQueries({ queryKey: ["site-settings"] });
    void logAdminAction("hero.publish", "site_settings", "general", {
      fields: heroFields,
      before: q.data?.merged,
      after: merged,
    });
    void markSaved("site_settings", "general");
    const c = await loadConfirmation("publish-hero");
    if (c) setConfirmation(c);
    toast.success("Hero published — live now");
  };

  const F = (label: string, key: keyof Settings, type: string = "text") => (
    <label className="block">
      <span className="text-xs font-semibold uppercase text-muted-foreground">{label}</span>
      <input
        type={type}
        value={(form[key] as string | number | undefined) ?? ""}
        onChange={(e) =>
          setForm({ ...form, [key]: type === "number" ? Number(e.target.value) : e.target.value })
        }
        className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
      />
    </label>
  );

  if (q.isLoading)
    return (
      <div className="grid place-items-center p-16">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );

  const rows = q.data?.rows ?? [];

  return (
    <section className="max-w-3xl">
      <h2 className="mb-1 font-serif text-2xl">Website Settings</h2>
      <p className="mb-6 text-sm text-muted-foreground">
        Everything on the storefront pulls from these values.
      </p>

      {confirmation ? (
        <VisibilityConfirmation c={confirmation} onDismiss={() => setConfirmation(null)} />
      ) : null}
      {saveError ? <SaveErrorPanel err={saveError} onDismiss={() => setSaveError(null)} /> : null}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card p-4">
        <div className="min-w-0">
          <h3 className="font-serif text-base">Force resync</h3>
          <p className="text-xs text-muted-foreground">
            Re-broadcasts cache invalidation to every open tab and verifies the storefront sees the
            latest saved row.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void forceResync()}
          disabled={resyncing}
          className="inline-flex shrink-0 items-center gap-2 rounded-full border border-border bg-background px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-60"
        >
          {resyncing ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <RefreshCw className="size-4" />
          )}
          {resyncing ? "Verifying…" : "Force resync"}
        </button>
      </div>

      <div className="mb-6 rounded-2xl border border-border/60 bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="font-serif text-base">Storefront visibility</h3>
            <p className="text-xs text-muted-foreground">
              Only rows marked <span className="font-semibold text-primary">Public</span> reach
              anonymous visitors. Private rows stay hidden by RLS.
            </p>
          </div>
          <Link
            to="/admin/sync-health"
            className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs font-semibold hover:bg-muted"
          >
            Sync health <ExternalLink className="size-3" />
          </Link>
        </div>
        <ul className="divide-y divide-border/40 rounded-xl border border-border/60">
          {rows.length === 0 && (
            <li className="p-3 text-xs text-muted-foreground">
              No settings rows yet — save once to create the <code>general</code> row.
            </li>
          )}
          {rows.map((r) => (
            <li key={r.key} className="flex items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{r.key}</code>
                  {r.is_public ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      <Eye className="size-3" /> Live on storefront
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                      <EyeOff className="size-3" /> Hidden (private)
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                  Updated {new Date(r.updated_at).toLocaleString()}
                </p>
              </div>
              <Link
                to={r.key === "general" ? "/" : "/admin/sync-health"}
                target={r.key === "general" ? "_blank" : undefined}
                rel={r.key === "general" ? "noopener" : undefined}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-3 py-1 text-xs font-semibold hover:bg-muted"
              >
                {r.key === "general" ? "View live" : "Details"} <ExternalLink className="size-3" />
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(form);
        }}
        className="space-y-8"
      >
        <fieldset className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
          <legend className="px-2 font-serif text-lg">Brand</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {F("Brand name", "brand_name")}
            {F("Support email", "support_email", "email")}
            {F("Support phone", "support_phone")}
            {F("WhatsApp number", "whatsapp")}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {F("Brand tagline", "brand_tagline")}
            {F("Partnerships email", "partnerships_email", "email")}
          </div>
          <label className="block">
            <span className="text-xs font-semibold uppercase text-muted-foreground">
              Brand description
            </span>
            <textarea
              value={form.brand_description ?? ""}
              onChange={(e) => setForm({ ...form, brand_description: e.target.value })}
              rows={2}
              className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold uppercase text-muted-foreground">
              Business address
            </span>
            <textarea
              value={form.address ?? ""}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              rows={2}
              className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
            />
          </label>
          {F("Business hours", "business_hours")}
          <div className="grid gap-3 sm:grid-cols-2">
            {F("Brand GSTIN", "brand_gstin")}
            {F("Brand Website URL", "brand_website")}
          </div>
          {F("Google Maps embed URL", "google_maps_url")}
        </fieldset>

        <fieldset className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
          <legend className="px-2 font-serif text-lg">Social</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {F("Instagram URL", "instagram")}
            {F("Facebook URL", "facebook")}
            {F("X / Twitter URL", "x_twitter")}
            {F("YouTube URL", "youtube")}
            {F("LinkedIn URL", "linkedin")}
            {F("Threads URL", "threads")}
            {F("Pinterest URL", "pinterest")}
            {F("Telegram URL", "telegram")}
            {F("Snapchat URL", "snapchat")}
          </div>
        </fieldset>

        <fieldset className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
          <legend className="px-2 font-serif text-lg">Footer</legend>
          {F("Footer tagline", "footer_tagline")}
          {F("Copyright line", "copyright")}
          <p className="text-[11px] text-muted-foreground">
            Leave copyright blank to auto-generate{" "}
            <code>
              © {new Date().getFullYear()} {form.brand_name || "Brand"}. All rights reserved.
            </code>
          </p>
        </fieldset>

        <fieldset className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
          <legend className="px-2 font-serif text-lg">Logo &amp; brand image</legend>
          <p className="text-xs text-muted-foreground">
            Upload PNG or SVG for the storefront header and footer. The dark variant is used
            automatically in dark mode. Both fields expose Replace and Delete controls.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-background p-3">
              <ImageUpload
                value={form.logo_url ?? null}
                onChange={(u) => setForm({ ...form, logo_url: u ?? "" })}
                folder="brand-logos"
                label="Logo — light backgrounds"
                aspect="aspect-[3/1]"
              />
            </div>
            <div className="rounded-xl border border-border bg-neutral-900 p-3">
              <ImageUpload
                value={form.logo_url_dark ?? null}
                onChange={(u) => setForm({ ...form, logo_url_dark: u ?? "" })}
                folder="brand-logos"
                label="Logo — dark theme (optional)"
                aspect="aspect-[3/1]"
              />
            </div>
          </div>
          {F("Logo alt text (accessibility)", "logo_alt")}
          <p className="text-[11px] text-muted-foreground">
            Alt text is spoken by screen readers and shown when the image fails to load. Defaults to
            the brand name if left blank.
          </p>
        </fieldset>

        <fieldset className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
          <legend className="px-2 font-serif text-lg">Order Invoice Email Template</legend>
          <p className="text-xs text-muted-foreground">
            Customise the automated email sent to customers after a successful order.
          </p>

          <div className="flex items-center gap-4 border-b border-border/40 pb-4">
            <button
              type="button"
              onClick={() => setForm({ ...form, email_invoice_preview_lang: "en" })}
              className={`rounded-lg border px-3 py-1 text-xs font-bold uppercase transition-all ${
                (form.email_invoice_preview_lang ?? "en") === "en"
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-background hover:border-primary/50"
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setForm({ ...form, email_invoice_preview_lang: "hi" })}
              className={`rounded-lg border px-3 py-1 text-xs font-bold uppercase transition-all ${
                form.email_invoice_preview_lang === "hi"
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-background hover:border-primary/50"
              }`}
            >
              Hindi
            </button>
          </div>

          {(form.email_invoice_preview_lang ?? "en") === "en" ? (
            <div className="space-y-3 pt-2">
              <div className="grid gap-3 sm:grid-cols-2">
                {F("Email Title (EN)", "email_invoice_title")}
                {F("Button Text (EN)", "email_invoice_button_text")}
              </div>
              <label className="block">
                <span className="text-xs font-semibold uppercase text-muted-foreground">
                  Email Body Content (EN)
                </span>
                <textarea
                  value={form.email_invoice_body ?? ""}
                  onChange={(e) => setForm({ ...form, email_invoice_body: e.target.value })}
                  rows={4}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
                />
              </label>
            </div>
          ) : (
            <div className="space-y-3 pt-2">
              <div className="grid gap-3 sm:grid-cols-2">
                {F("Email Title (HI)", "email_invoice_title_hi")}
                {F("Button Text (HI)", "email_invoice_button_text_hi")}
              </div>
              <label className="block">
                <span className="text-xs font-semibold uppercase text-muted-foreground">
                  Email Body Content (HI)
                </span>
                <textarea
                  value={form.email_invoice_body_hi ?? ""}
                  onChange={(e) => setForm({ ...form, email_invoice_body_hi: e.target.value })}
                  rows={4}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
                />
              </label>
            </div>
          )}

          <div className="flex items-center gap-2 pt-2">
            <Toggle
              checked={form.email_invoice_show_summary ?? true}
              onChange={(v) => setForm({ ...form, email_invoice_show_summary: v })}
              label="Include Order Summary in email"
            />
          </div>
          <p className="text-[11px] text-muted-foreground italic">
            Note: The Invoice PDF will always be attached to this email.
          </p>

          
          <div className="mt-6 space-y-4 rounded-xl border border-primary/20 bg-primary/5 p-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-primary">Email Live Preview</h4>
              <div className="flex items-center gap-2">
                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Sample Order ID</label>
                <input 
                  type="text"
                  placeholder="Order ID or Number"
                  value={form.email_invoice_preview_order_id ?? ""}
                  onChange={(e) => setForm({ ...form, email_invoice_preview_order_id: e.target.value })}
                  className="rounded border border-border bg-background px-2 py-0.5 text-[10px] focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>
            
            <EmailInvoicePreview 
              config={form} 
              orderId={form.email_invoice_preview_order_id} 
            />
          </div>
        </fieldset>

        <fieldset className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
          <legend className="px-2 font-serif text-lg">SEO defaults</legend>
          <p className="text-xs text-muted-foreground">
            Applied on every route as a fallback. Per-page overrides in{" "}
            <Link to="/admin/seo" className="underline">
              SEO editor
            </Link>{" "}
            take precedence.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {F("Default meta title", "seo_default_title")}
            {F("Title suffix (e.g. brand name)", "seo_title_suffix")}
          </div>
          <label className="block">
            <span className="text-xs font-semibold uppercase text-muted-foreground">
              Default meta description
            </span>
            <textarea
              value={form.seo_default_description ?? ""}
              onChange={(e) => setForm({ ...form, seo_default_description: e.target.value })}
              rows={2}
              maxLength={160}
              className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
            />
            <span className="mt-1 block text-[11px] text-muted-foreground">
              {(form.seo_default_description ?? "").length}/160
            </span>
          </label>
          {F("Default OpenGraph / social image URL", "seo_default_og_image")}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold uppercase text-muted-foreground">
                Twitter card
              </span>
              <select
                value={form.seo_default_twitter_card ?? "summary_large_image"}
                onChange={(e) => setForm({ ...form, seo_default_twitter_card: e.target.value })}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
              >
                <option value="summary_large_image">summary_large_image</option>
                <option value="summary">summary</option>
              </select>
            </label>
            {F("Canonical base URL (e.g. https://veggiedoor.com)", "seo_canonical_base")}
          </div>
          {form.seo_default_og_image && (
            <div className="rounded-xl border border-border bg-background p-3">
              <p className="mb-1 text-[10px] uppercase text-muted-foreground">OG image preview</p>
              <img
                src={form.seo_default_og_image}
                alt="Social preview"
                className="max-h-40 rounded-lg object-cover"
              />
            </div>
          )}
          <div className="mt-6 space-y-4 rounded-xl border border-primary/20 bg-primary/5 p-4">
            <h4 className="text-sm font-semibold text-primary">Footer Live Preview</h4>
            <div className="overflow-hidden rounded-lg border border-border bg-background">
              <Footer2Demo />
            </div>
            <p className="text-[10px] text-muted-foreground italic text-center">
              This preview reflects your current Brand, Social, and Footer settings.
            </p>
          </div>
        </fieldset>

        <fieldset className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
          <legend className="px-2 font-serif text-lg">Newsletter branding</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-bold uppercase text-muted-foreground">Verification Email (Opt-in)</p>
              {F("Verify Title", "email_newsletter_verify_title")}
              <label className="mt-2 block">
                <span className="text-xs font-semibold uppercase text-muted-foreground">Verify Body</span>
                <textarea
                  value={form.email_newsletter_verify_body ?? ""}
                  onChange={(e) => setForm({ ...form, email_newsletter_verify_body: e.target.value })}
                  rows={3}
                  placeholder="Welcome! Please verify your email to start receiving our harvest updates..."
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
                />
              </label>
            </div>
            <div>
              <p className="mb-2 text-xs font-bold uppercase text-muted-foreground">Welcome Email (Active)</p>
              {F("Welcome Title", "email_newsletter_welcome_title")}
              <label className="mt-2 block">
                <span className="text-xs font-semibold uppercase text-muted-foreground">Welcome Body</span>
                <textarea
                  value={form.email_newsletter_welcome_body ?? ""}
                  onChange={(e) => setForm({ ...form, email_newsletter_welcome_body: e.target.value })}
                  rows={3}
                  placeholder="You're now subscribed! Enjoy 10% off your next order..."
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
                />
              </label>
            </div>
          </div>
          <p className="text-[10px] text-muted-foreground">
            Variables: {"{verification_url}"}, {"{unsubscribe_url}"}, {"{email}"}
          </p>
        </fieldset>

        <fieldset className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
          <legend className="px-2 font-serif text-lg">Commerce</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {F("Delivery fee (₹)", "delivery_fee", "number")}
            {F("Free delivery above (₹)", "free_delivery_min", "number")}
            {F("Tax rate (%)", "tax_rate", "number")}
            {F("Minimum order value (₹)", "min_order_value", "number")}
            {F("Delivery radius (km)", "delivery_radius_km", "number")}
          </div>
        </fieldset>

        <fieldset className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
          <legend className="px-2 font-serif text-lg">Newsletter branding</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-bold uppercase text-muted-foreground">Verification Email (Opt-in)</p>
              {F("Verify Title", "email_newsletter_verify_title")}
              <label className="mt-2 block">
                <span className="text-xs font-semibold uppercase text-muted-foreground">Verify Body</span>
                <textarea
                  value={form.email_newsletter_verify_body ?? ""}
                  onChange={(e) => setForm({ ...form, email_newsletter_verify_body: e.target.value })}
                  rows={3}
                  placeholder="Welcome! Please verify your email to start receiving our harvest updates..."
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
                />
              </label>
            </div>
            <div>
              <p className="mb-2 text-xs font-bold uppercase text-muted-foreground">Welcome Email (Active)</p>
              {F("Welcome Title", "email_newsletter_welcome_title")}
              <label className="mt-2 block">
                <span className="text-xs font-semibold uppercase text-muted-foreground">Welcome Body</span>
                <textarea
                  value={form.email_newsletter_welcome_body ?? ""}
                  onChange={(e) => setForm({ ...form, email_newsletter_welcome_body: e.target.value })}
                  rows={3}
                  placeholder="You're now subscribed! Enjoy 10% off your next order..."
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
                />
              </label>
            </div>
          </div>
          <p className="text-[10px] text-muted-foreground">
            Variables: {"{verification_url}"}, {"{unsubscribe_url}"}, {"{email}"}
          </p>
        </fieldset>

        <fieldset className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
          <legend className="px-2 font-serif text-lg">Homepage content</legend>
          {F("Hero headline", "hero_headline")}
          <label className="block">
            <span className="text-xs font-semibold uppercase text-muted-foreground">
              Hero subtitle
            </span>
            <textarea
              value={form.hero_subtitle ?? ""}
              onChange={(e) => setForm({ ...form, hero_subtitle: e.target.value })}
              rows={2}
              className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
            />
          </label>
          {F("Site-wide announcement", "announcement")}
        </fieldset>

        <fieldset className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
          <legend className="px-2 font-serif text-lg">Hero background video</legend>
          <p className="text-xs text-muted-foreground">
            A subtle looping farm video plays behind the hero. Users on slow networks or with
            reduced-motion enabled see the poster image instead.
          </p>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={!!form.hero_video_enabled}
              onChange={(e) => setForm({ ...form, hero_video_enabled: e.target.checked })}
            />
            <span>Enable hero background video</span>
          </label>
          <HeroVideoUpload
            slot="desktop"
            onDone={(r) =>
              setForm((f) => ({
                ...f,
                hero_video_url: r.videoUrl,
                hero_poster_url: f.hero_poster_url || r.posterUrl,
              }))
            }
          />
          {F("Desktop video URL (MP4/WebM)", "hero_video_url")}
          <HeroVideoUpload
            slot="mobile"
            onDone={(r) => setForm((f) => ({ ...f, hero_video_url_mobile: r.videoUrl }))}
          />
          {F("Mobile video URL (optional smaller export)", "hero_video_url_mobile")}
          <label className="block">
            <span className="text-xs font-semibold uppercase text-muted-foreground">
              HLS playlist URL (.m3u8 — optional adaptive stream)
            </span>
            <input
              type="url"
              placeholder="https://stream.example.com/hero/master.m3u8"
              value={form.hero_video_hls_url ?? ""}
              onChange={(e) => setForm({ ...form, hero_video_hls_url: e.target.value })}
              className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <span className="mt-1 block text-[11px] text-muted-foreground">
              Paste a pre-transcoded HLS master playlist (Mux, Cloudflare Stream, Bunny). The
              storefront player picks the right bitrate per device; MP4 sources above act as
              fallback.
            </span>
          </label>
          {F("Poster / fallback image URL", "hero_poster_url")}
          <label className="block">
            <span className="text-xs font-semibold uppercase text-muted-foreground">
              Per-page poster overrides
            </span>
            <textarea
              rows={3}
              placeholder={
                "/shop = https://cdn.example.com/shop-hero.jpg\n/recipes = https://cdn.example.com/recipes-hero.jpg"
              }
              value={form.hero_poster_overrides ?? ""}
              onChange={(e) => setForm({ ...form, hero_poster_overrides: e.target.value })}
              className="mt-1 w-full rounded-lg border bg-background px-3 py-2 text-sm"
            />
            <span className="mt-1 block text-[11px] text-muted-foreground">
              One rule per line: route = image URL. Used when the hero video can&apos;t stream.
            </span>
          </label>
          <label className="block">
            <span className="text-xs font-semibold uppercase text-muted-foreground">
              Overlay darkness ({Math.round((form.hero_overlay_opacity ?? 0.45) * 100)}%)
            </span>
            <input
              type="range"
              min={0}
              max={0.85}
              step={0.05}
              value={form.hero_overlay_opacity ?? 0.45}
              onChange={(e) => setForm({ ...form, hero_overlay_opacity: Number(e.target.value) })}
              className="mt-2 w-full accent-primary"
            />
          </label>
          <div className="mt-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Live preview
            </p>
            <HeroPreviewPanel config={form} published={q.data?.merged} onPublish={publishHero} />
          </div>
        </fieldset>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={save.isPending}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {save.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}{" "}
            Save all
          </button>
        </div>
      </form>

      <NotificationSoundPrefs />
    </section>
  );
}


function EmailInvoicePreview({ config, orderId }: { config: Settings; orderId?: string }) {
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [showPdf, setShowPdf] = useState(false);

  useEffect(() => {
    if (!orderId) {
      setOrder(null);
      return;
    }
    const load = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from("orders")
          .select("*, order_items(*)")
          .or(`id.eq.${orderId},order_number.eq.${orderId}`)
          .maybeSingle();
        if (error) throw error;
        setOrder(data);
      } catch (e) {
        console.error("Preview load error:", e);
      } finally {
        setLoading(false);
      }
    };
    const t = setTimeout(load, 500);
    return () => clearTimeout(t);
  }, [orderId]);

  const lang = config.email_invoice_preview_lang ?? "en";
  const suffix = lang === "hi" ? "_hi" : "";

  const title =
    (config[`email_invoice_title${suffix}` as keyof Settings] as string) ||
    (lang === "hi" ? "आपके ऑर्डर के लिए धन्यवाद!" : "Thank you for your order!");
  const body =
    (config[`email_invoice_body${suffix}` as keyof Settings] as string) ||
    (lang === "hi"
      ? "आपका ऑर्डर कन्फर्म हो गया है और तैयार किया जा रहा है।"
      : "Your order has been confirmed and is being prepared.");
  const btnText =
    (config[`email_invoice_button_text${suffix}` as keyof Settings] as string) ||
    (lang === "hi" ? "ऑर्डर ट्रैक करें" : "Track Order");
  const showSummary = config.email_invoice_show_summary !== false;

  const sampleOrder = order || {
    order_number: "VD-12345",
    total: 1250.0,
    created_at: new Date().toISOString(),
    address_snapshot: { name: "Sample Customer", line1: "123 Green Lane", city: "Mumbai" },
    order_items: [
      { product_name: "Exotic Avocado", quantity: 2, line_total: 400, unit_price: 200 },
      { product_name: "Fresh Broccoli", quantity: 1, line_total: 150, unit_price: 150 },
    ],
  };

  async function previewPdf() {
    try {
      const { downloadDbInvoice } = await import("@/lib/receipt-db");
      await downloadDbInvoice(
        sampleOrder,
        sampleOrder.order_items || [],
        (slug) => slug.replace(/-/g, " "),
      );
      toast.success("PDF Invoice generated for review");
    } catch (e) {
      toast.error("PDF generation failed");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-1">
        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          Preview Selection
        </span>
        <button
          type="button"
          onClick={previewPdf}
          className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[10px] font-bold text-primary hover:bg-primary/20"
        >
          <Download className="size-3" /> Preview PDF Attachment
        </button>
      </div>

      <div className="overflow-hidden rounded-lg border border-border/60 bg-white shadow-inner">
        <div className="flex items-center justify-between border-b bg-muted/30 px-3 py-1.5">
          <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
            {lang === "hi" ? "हिंदी (Hindi) Email Rendering" : "English Email Rendering"}
          </span>
          {loading && <Loader2 className="size-3 animate-spin text-primary" />}
        </div>
        <div className="p-6 text-slate-800" style={{ fontFamily: "sans-serif" }}>
          <div className="mb-6 flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Rocket className="size-5" />
            </div>
            <span className="font-serif text-lg font-bold text-emerald-800">VeggieDoor</span>
          </div>

          <h1 className="mb-4 text-xl font-bold text-emerald-700">{title}</h1>
          <p className="mb-4 text-sm">
            {lang === "hi" ? "नमस्ते" : "Hi"}{" "}
            {sampleOrder.address_snapshot?.name || (lang === "hi" ? "ग्राहक" : "Customer")},
          </p>
          <p className="mb-6 whitespace-pre-wrap text-sm leading-relaxed">{body}</p>

          {showSummary && (
            <div className="mb-6 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
              <h4 className="mb-3 text-[10px] font-bold uppercase tracking-widest text-emerald-800">
                {lang === "hi" ? "ऑर्डर सारांश" : "Order Summary"} · {sampleOrder.order_number}
              </h4>
              <div className="space-y-2">
                {(sampleOrder.order_items || []).slice(0, 3).map((it: any, i: number) => (
                  <div key={i} className="flex justify-between text-xs">
                    <span className="text-muted-foreground">
                      {it.product_name} x {it.quantity}
                    </span>
                    <span className="font-medium">₹{it.line_total}</span>
                  </div>
                ))}
                <div className="flex justify-between border-t border-emerald-200/50 pt-2 text-sm font-bold text-emerald-900">
                  <span>{lang === "hi" ? "कुल राशि" : "Total Amount"}</span>
                  <span>₹{sampleOrder.total}</span>
                </div>
              </div>
            </div>
          )}

          <p className="mb-8 text-xs text-muted-foreground">
            {lang === "hi"
              ? "हमने आपकी रिकॉर्ड के लिए इस ईमेल में अपना आधिकारिक टैक्स इनवॉइस PDF संलग्न किया है।"
              : "We've attached your official tax invoice PDF to this email for your records."}
          </p>

          <div className="mb-8 flex justify-center">
            <button className="rounded-full bg-emerald-700 px-8 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-700/20">
              {btnText}
            </button>
          </div>

          <div className="border-t border-slate-100 pt-6 text-center text-[10px] text-slate-400">
            <p>
              © {new Date().getFullYear()} VeggieDoor ·{" "}
              {lang === "hi" ? "खेत से ताज़ा, आपके द्वार पर।" : "Farm-fresh, at your door."}
            </p>
            <p className="mt-1">hello@veggiedoor.com · veggieDoor.com</p>
          </div>
        </div>
      </div>
    </div>
  );
}


function Toggle({

  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <span className="relative inline-flex h-5 w-9 items-center">
        <input
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="absolute inset-0 rounded-full bg-muted transition-colors peer-checked:bg-primary" />
        <span className="absolute left-0.5 size-4 rounded-full bg-background shadow transition-transform peer-checked:translate-x-4" />
      </span>
      <span>{label}</span>
    </label>
  );
}

function NotificationSoundPrefs() {
  const sfx = useSfxPrefs();
  const notif = useNotifPrefs();
  const sources = Object.keys(SOURCE_LABELS) as NotifSource[];
  const canVibrate = typeof navigator !== "undefined" && typeof navigator.vibrate === "function";

  const testSounds: { name: SfxName; label: string; essential: boolean }[] = [
    { name: "click", label: "Click", essential: false },
    { name: "add", label: "Add", essential: false },
    { name: "success", label: "Success", essential: true },
    { name: "error", label: "Error", essential: true },
    { name: "notify", label: "Bell", essential: false },
    { name: "checkout", label: "Checkout", essential: true },
  ];

  return (
    <section className="mt-10 space-y-6">
      <div>
        <h3 className="font-serif text-xl">Sound &amp; notifications</h3>
        <p className="text-sm text-muted-foreground">
          Choose which admin events surface as toasts vs. the bell inbox, and control interface
          sound. Preferences sync to your profile and follow you across devices.
        </p>
      </div>

      <fieldset className="rounded-2xl border border-border/60 bg-card p-5">
        <legend className="px-2 font-serif text-lg">Interface sound</legend>
        <div className="flex flex-wrap items-center gap-4">
          <Toggle
            checked={sfx.enabled}
            onChange={(v) => {
              const b = sfx.enabled;
              setSfxEnabled(v);
              auditSfx("enabled", b, v, 0);
            }}
            label={sfx.enabled ? "Sounds enabled" : "Sounds muted"}
          />
          <div className="flex items-center gap-2">
            {sfx.enabled ? (
              <Volume2 className="size-4 text-muted-foreground" />
            ) : (
              <VolumeX className="size-4 text-muted-foreground" />
            )}
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={sfx.volume}
              onChange={(e) => {
                const b = sfx.volume;
                const n = Number(e.target.value);
                setSfxVolume(n);
                auditSfx("volume", b, n);
              }}
              disabled={!sfx.enabled}
              className="w-40 accent-primary disabled:opacity-40"
            />
            <span className="w-8 text-xs tabular-nums text-muted-foreground">
              {Math.round(sfx.volume * 100)}%
            </span>
          </div>
        </div>
        <div className="mt-4 border-t border-border/40 pt-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Sound test panel
          </p>
          <p className="mb-3 text-xs text-muted-foreground">
            Toggle each cue, upload a custom clip, and preview. Sounds marked{" "}
            <span className="rounded bg-primary/10 px-1 text-primary">critical</span> keep playing
            even in reduced-motion mode.
          </p>
          <div className="divide-y divide-border/40 rounded-xl border border-border/60">
            {testSounds.map((s) => (
              <SoundRow key={s.name} s={s} sfx={sfx} />
            ))}
          </div>
        </div>
      </fieldset>

      <fieldset className="rounded-2xl border border-border/60 bg-card p-5">
        <legend className="px-2 font-serif text-lg">Accessibility</legend>
        <div className="space-y-3">
          <label className="flex items-start gap-3">
            <span className="mt-0.5 grid size-9 place-items-center rounded-full bg-muted">
              <Sparkles className="size-4 text-muted-foreground" />
            </span>
            <span className="flex-1">
              <span className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">Reduced motion &amp; sound</span>
                <Toggle
                  checked={sfx.reducedMotion}
                  onChange={(v) => {
                    const b = sfx.reducedMotion;
                    setSfxReducedMotion(v);
                    auditSfx("reducedMotion", b, v, 0);
                  }}
                  label=""
                />
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">
                Silences ambient SFX (clicks, add-to-cart, bell chimes) and softens non-essential UI
                motion. Critical confirmations, errors, and order alerts stay audible.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-3">
            <span className="mt-0.5 grid size-9 place-items-center rounded-full bg-muted">
              <Vibrate className="size-4 text-muted-foreground" />
            </span>
            <span className="flex-1">
              <span className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">Mobile vibration haptics</span>
                <Toggle
                  checked={sfx.haptics}
                  onChange={(v) => {
                    const b = sfx.haptics;
                    setSfxHaptics(v);
                    auditSfx("haptics", b, v, 0);
                  }}
                  label=""
                />
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">
                Adds a short buzz to bell alerts and order confirmation on supported devices.{" "}
                {canVibrate ? (
                  <button
                    type="button"
                    onClick={() => vibrate("celebrate")}
                    disabled={!sfx.haptics}
                    className="font-semibold text-primary hover:underline disabled:no-underline disabled:opacity-40"
                  >
                    Test vibration
                  </button>
                ) : (
                  <span className="italic">
                    Your current browser does not expose the vibration API.
                  </span>
                )}
              </span>
            </span>
          </label>
        </div>
      </fieldset>

      <fieldset className="rounded-2xl border border-border/60 bg-card p-5">
        <legend className="px-2 font-serif text-lg">Notification channels</legend>
        <p className="mb-3 text-xs text-muted-foreground">
          Toggle toasts and the bell inbox independently per source. Repeated retries within a few
          seconds are automatically coalesced with a count badge so a flapping job can't spam you.
        </p>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <th className="py-2">Source</th>
              <th className="py-2">
                <span className="inline-flex items-center gap-1">
                  <MessageSquare className="size-3.5" /> Toast
                </span>
              </th>
              <th className="py-2">
                <span className="inline-flex items-center gap-1">
                  <Bell className="size-3.5" /> Bell
                </span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {sources.map((src) => (
              <tr key={src}>
                <td className="py-2.5">{SOURCE_LABELS[src]}</td>
                <td className="py-2.5">
                  <Toggle
                    checked={notif[src].toast}
                    onChange={(v) => setChannelEnabled(src, "toast", v)}
                    label=""
                  />
                </td>
                <td className="py-2.5">
                  <Toggle
                    checked={notif[src].bell}
                    onChange={(v) => setChannelEnabled(src, "bell", v)}
                    label=""
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </fieldset>

      <HapticPolicyPanel />
    </section>
  );
}

function HapticPolicyPanel() {
  const current = useHapticSettings();
  const [draft, setDraft] = useState<HapticSettings>(current);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setDraft(current);
  }, [current]);
  const canVibrate = typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
  const dirty =
    draft.intensity !== current.intensity ||
    draft.bell !== current.bell ||
    draft.order !== current.order;

  async function onSave() {
    setSaving(true);
    try {
      await saveHapticSettings(draft);
      toast.success("Haptic policy updated for all users");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const intensityLabel =
    draft.intensity === 0
      ? "Off"
      : draft.intensity < 0.75
        ? "Subtle"
        : draft.intensity < 1.25
          ? "Normal"
          : draft.intensity < 1.75
            ? "Firm"
            : "Strong";

  return (
    <fieldset className="rounded-2xl border border-border/60 bg-card p-5">
      <legend className="px-2 font-serif text-lg">Haptic policy (admin-controlled)</legend>
      <p className="mb-4 text-xs text-muted-foreground">
        Global vibration behaviour for every user on supported mobile devices. Individual users
        cannot override this from the storefront.
      </p>

      <div className="space-y-4">
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-sm font-semibold">Intensity</span>
            <span className="text-xs text-muted-foreground">
              {intensityLabel} · {Math.round(draft.intensity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={2}
            step={0.25}
            value={draft.intensity}
            onChange={(e) => setDraft({ ...draft, intensity: Number(e.target.value) })}
            className="w-full accent-primary"
            aria-label="Haptic intensity"
          />
          <div className="mt-1 flex justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
            <span>Off</span>
            <span>Normal</span>
            <span>Strong</span>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex items-start gap-3 rounded-xl border border-border/60 p-3">
            <Bell className="mt-0.5 size-4 text-muted-foreground" />
            <span className="flex-1">
              <span className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">Notification bell</span>
                <Toggle
                  checked={draft.bell}
                  onChange={(v) => setDraft({ ...draft, bell: v })}
                  label=""
                />
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">
                Buzz when a bell alert (job / import) arrives.
              </span>
              {canVibrate && (
                <button
                  type="button"
                  onClick={() => vibrate("notify", "bell")}
                  className="mt-1 text-xs font-semibold text-primary hover:underline"
                >
                  Test bell buzz
                </button>
              )}
            </span>
          </label>
          <label className="flex items-start gap-3 rounded-xl border border-border/60 p-3">
            <Vibrate className="mt-0.5 size-4 text-muted-foreground" />
            <span className="flex-1">
              <span className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">Order confirmation</span>
                <Toggle
                  checked={draft.order}
                  onChange={(v) => setDraft({ ...draft, order: v })}
                  label=""
                />
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">
                Celebratory pattern after checkout success.
              </span>
              {canVibrate && (
                <button
                  type="button"
                  onClick={() => vibrate("celebrate", "order")}
                  className="mt-1 text-xs font-semibold text-primary hover:underline"
                >
                  Test order buzz
                </button>
              )}
            </span>
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onSave}
            disabled={!dirty || saving}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}{" "}
            Save haptic policy
          </button>
        </div>
      </div>
    </fieldset>
  );
}

function SoundRow({
  s,
  sfx,
}: {
  s: { name: SfxName; label: string; essential: boolean };
  sfx: ReturnType<typeof useSfxPrefs>;
}) {
  const [uploading, setUploading] = useState(false);
  const on = sfx.actions[s.name] !== false;
  const custom = sfx.customUrls[s.name];

  async function upload(file: File) {
    if (!file.type.startsWith("audio/")) {
      toast.error("Only audio files");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Max 2 MB");
      return;
    }
    setUploading(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "mp3";
      const path = `sounds/${s.name}-${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage
        .from("cms-media")
        .upload(path, file, { cacheControl: "31536000", upsert: false, contentType: file.type });
      if (error) throw error;
      const { data } = supabase.storage.from("cms-media").getPublicUrl(path);
      setSfxCustomUrl(s.name, data.publicUrl);
      void logAdminAction(`sound.customUrl.${s.name}`, "settings", null, {
        before: custom ?? null,
        after: data.publicUrl,
      });
      toast.success(`Custom ${s.label} sound uploaded`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex items-center gap-3 p-3">
      <Toggle
        checked={on}
        onChange={(v) => {
          setSfxAction(s.name, v);
          void logAdminAction(`sound.action.${s.name}`, "settings", null, { before: on, after: v });
        }}
        label=""
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground">
          {s.label}
          {s.essential && (
            <span className="ml-2 rounded-full bg-primary/10 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-primary">
              critical
            </span>
          )}
          {custom && (
            <span className="ml-2 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              custom
            </span>
          )}
        </p>
        <p className="truncate text-[11px] text-muted-foreground">
          {custom ?? "Synthesized default cue"}
        </p>
      </div>
      <button
        type="button"
        onClick={() => playSfx(s.name)}
        disabled={!sfx.enabled || !on || (sfx.reducedMotion && !s.essential)}
        title={
          sfx.reducedMotion && !s.essential
            ? "Silenced by reduced-motion mode"
            : `Preview ${s.label}`
        }
        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-muted disabled:opacity-40"
      >
        <Play className="size-3" /> Preview
      </button>
      <label
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-muted ${uploading ? "opacity-60" : ""}`}
      >
        {uploading ? <Loader2 className="size-3 animate-spin" /> : <Upload className="size-3" />}{" "}
        {custom ? "Replace" : "Upload"}
        <input
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.currentTarget.value = "";
            if (f) void upload(f);
          }}
        />
      </label>
      {custom && (
        <button
          type="button"
          onClick={() => {
            setSfxCustomUrl(s.name, null);
            void logAdminAction(`sound.customUrl.${s.name}`, "settings", null, {
              before: custom ?? null,
              after: null,
            });
            toast.success("Reverted to default cue");
          }}
          className="grid size-8 place-items-center rounded-full border border-border text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          aria-label={`Remove custom ${s.label} sound`}
          title="Revert to default"
        >
          <Trash2 className="size-3.5" />
        </button>
      )}
    </div>
  );
}

function HeroVideoUpload({
  slot,
  onDone,
}: {
  slot: "desktop" | "mobile";
  onDone: (r: import("@/lib/hero-video-upload").HeroVideoUploadResult) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<HeroUploadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastFile, setLastFile] = useState<File | null>(null);
  const [attempts, setAttempts] = useState(0);

  const label = slot === "desktop" ? "Upload desktop video" : "Upload mobile variant";
  const help =
    slot === "desktop"
      ? "MP4 (H.264) or WebM, up to 25MB. A poster frame is captured automatically."
      : "Smaller 720p export for phones. Served automatically at ≤768px width.";

  async function handle(file: File) {
    setLastFile(file);
    setAttempts((n) => n + 1);
    setBusy(true);
    setError(null);
    setProgress(null);
    try {
      const result = await uploadHeroVideo(file, setProgress);
      onDone(result);
      toast.success(`${slot === "desktop" ? "Desktop" : "Mobile"} video ready`);
      setAttempts(0);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  const pct = progress?.ratio != null ? Math.round(progress.ratio * 100) : null;

  return (
    <div className="rounded-xl border border-dashed border-border/70 bg-muted/30 p-3 text-sm">
      <label className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
          <Upload className="size-4" />
        </span>
        <span className="flex-1">
          <span className="block font-semibold text-foreground">{label}</span>
          <span className="block text-xs text-muted-foreground">{help}</span>
        </span>
        <input
          type="file"
          accept="video/mp4,video/webm,video/*"
          disabled={busy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handle(f);
            e.target.value = "";
          }}
          className="block w-40 text-xs file:mr-2 file:rounded-full file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary-foreground disabled:opacity-50"
        />
      </label>
      {progress ? (
        <div className="mt-2 space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{progress.message}</span>
            {pct != null && <span className="tabular-nums">{pct}%</span>}
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-200"
              style={{
                width: `${pct ?? (progress.step === "done" ? 100 : progress.step === "signing" ? 95 : progress.step === "uploading-poster" ? 88 : progress.step === "uploading-video" ? 10 : 5)}%`,
              }}
            />
          </div>
        </div>
      ) : null}
      {error ? (
        <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <span className="min-w-0 truncate">
            <strong className="font-semibold">Upload failed:</strong> {error}
            {attempts > 1 && <span className="ml-1 opacity-70">(attempt {attempts})</span>}
          </span>
          {lastFile ? (
            <button
              type="button"
              onClick={() => void handle(lastFile)}
              disabled={busy}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-destructive/50 bg-background px-2.5 py-1 font-semibold text-destructive hover:bg-destructive hover:text-destructive-foreground disabled:opacity-50"
            >
              <RefreshCw className="size-3" /> Retry
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

// Silence unused-import lint noise if Rocket import gets tree-shaken out
const _rocket = Rocket;

function SaveErrorPanel({
  err,
  onDismiss,
}: {
  err: {
    kind: "save" | "publish-hero" | "resync";
    message: string;
    code?: string | null;
    hint?: string | null;
    details?: string | null;
    at: string;
  };
  onDismiss: () => void;
}) {
  const label =
    err.kind === "save"
      ? "Save failed to propagate"
      : err.kind === "publish-hero"
        ? "Hero publish failed"
        : "Force resync failed";
  const looksLikeRls = /row-level security|permission denied|RLS|not allowed/i.test(
    err.message + " " + (err.details || ""),
  );
  return (
    <div
      className="mb-6 rounded-2xl border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive"
      role="alert"
      aria-live="assertive"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-background/70">
          <AlertTriangle className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{label}</p>
          <p className="mt-0.5 break-words text-xs opacity-90">{err.message}</p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11px] opacity-80">
            {err.code && (
              <>
                <dt className="font-semibold">Code</dt>
                <dd className="font-mono break-all">{err.code}</dd>
              </>
            )}
            {err.hint && (
              <>
                <dt className="font-semibold">Hint</dt>
                <dd className="break-words">{err.hint}</dd>
              </>
            )}
            {err.details && (
              <>
                <dt className="font-semibold">Details</dt>
                <dd className="break-words">{err.details}</dd>
              </>
            )}
            <dt className="font-semibold">When</dt>
            <dd>{new Date(err.at).toLocaleTimeString()}</dd>
          </dl>
          {looksLikeRls && (
            <p className="mt-2 rounded-lg border border-current/30 bg-background/60 p-2 text-[11px]">
              This looks like a Row-Level Security block. The signed-in admin needs an update policy
              on <code>site_settings</code>, and the row must be marked{" "}
              <code>is_public = true</code> for anonymous storefront reads.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              to="/admin/sync-health"
              className="inline-flex items-center gap-1 rounded-full border border-current/40 bg-background/70 px-3 py-1 text-xs font-semibold hover:bg-background"
            >
              Open Sync health <ExternalLink className="size-3" />
            </Link>
            <button
              type="button"
              onClick={onDismiss}
              className="ml-auto text-xs font-semibold underline-offset-2 hover:underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function VisibilityConfirmation({
  c,
  onDismiss,
}: {
  c: {
    kind: "save" | "publish-hero";
    is_public: boolean;
    updated_at: string;
    hero_enabled?: boolean;
    hero_url?: string | null;
  };
  onDismiss: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const secs = Math.max(0, Math.round((now - new Date(c.updated_at).getTime()) / 1000));
  const heroLive =
    c.kind === "publish-hero" ? c.is_public && !!c.hero_enabled && !!c.hero_url : null;
  const visible = c.kind === "publish-hero" ? heroLive === true : c.is_public;
  const tone = visible
    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
    : "border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200";
  return (
    <div
      className={`mb-6 flex items-start gap-3 rounded-2xl border p-4 ${tone}`}
      role="status"
      aria-live="polite"
    >
      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-background/60">
        {visible ? <CheckCircle2 className="size-5" /> : <AlertTriangle className="size-5" />}
      </span>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold">
          {c.kind === "publish-hero" ? "Hero published" : "Settings saved"} —{" "}
          {visible ? "should be visible now on the storefront." : "not visible to visitors yet."}
        </p>
        <ul className="mt-1 space-y-0.5 text-xs opacity-90">
          <li>
            <span className="font-semibold">Public flag:</span>{" "}
            {c.is_public ? "on (anonymous visitors can read)" : "off (row hidden by RLS)"}
          </li>
          {c.kind === "publish-hero" && (
            <li>
              <span className="font-semibold">Hero video:</span>{" "}
              {c.hero_url
                ? c.hero_enabled
                  ? "enabled and pointing at a source URL"
                  : "disabled — enable the toggle to play it"
                : "no source URL — upload a video or paste a URL"}
            </li>
          )}
          <li>
            <span className="font-semibold">Last synced:</span>{" "}
            {secs < 5
              ? "just now"
              : secs < 60
                ? `${secs}s ago`
                : new Date(c.updated_at).toLocaleTimeString()}
          </li>
        </ul>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <a
            href="/"
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-1 rounded-full border border-current/40 bg-background/70 px-3 py-1 text-xs font-semibold hover:bg-background"
          >
            Open live storefront <ExternalLink className="size-3" />
          </a>
          <Link
            to="/admin/sync-health"
            className="inline-flex items-center gap-1 rounded-full border border-current/40 bg-background/70 px-3 py-1 text-xs font-semibold hover:bg-background"
          >
            Sync health <ExternalLink className="size-3" />
          </Link>
          <button
            type="button"
            onClick={onDismiss}
            className="ml-auto text-xs font-semibold underline-offset-2 hover:underline"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
