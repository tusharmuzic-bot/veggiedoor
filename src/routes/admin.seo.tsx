import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ImageUpload } from "@/components/veggie/ImageUpload";
import { toast } from "sonner";
import { Plus, Trash2, Save, Search, ArrowRight, Globe, X, FileCode2 } from "lucide-react";
import { validateJsonLd } from "@/lib/seo.functions";
import { markSaved } from "@/lib/propagation-metrics";
import { logAdminAction } from "@/lib/admin-audit";
import { useServerFn } from "@tanstack/react-start";
import {
  listSearchConsoleSites,
  listSearchConsoleSitemaps,
  submitSearchConsoleSitemap,
  inspectSearchConsoleUrl,
  type GscSite,
  type GscSitemap,
} from "@/lib/search-console.functions";
import { Loader2, RefreshCw, Send } from "lucide-react";

export const Route = createFileRoute("/admin/seo")({
  component: SeoAdmin,
  head: () => ({
    meta: [{ title: "SEO · Admin" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});

type Tab = "pages" | "redirects" | "sitemap";

type PageSeo = {
  id: string;
  path: string;
  title: string | null;
  description: string | null;
  og_title: string | null;
  og_description: string | null;
  og_image_url: string | null;
  twitter_card: string | null;
  canonical_url: string | null;
  robots: string | null;
  schema_json: unknown;
};
type Redirect = {
  id: string;
  from_path: string;
  to_path: string;
  status_code: number;
  is_active: boolean;
};

function SeoAdmin() {
  const [tab, setTab] = useState<Tab>("pages");
  return (
    <div>
      <div className="mb-6">
        <h1 className="font-serif text-3xl md:text-4xl">SEO</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Per-page metadata, redirects, and sitemap tools.
        </p>
      </div>
      <div className="mb-5 inline-flex rounded-full border border-border bg-card p-1">
        {(
          [
            ["pages", "Pages", Globe],
            ["redirects", "Redirects", ArrowRight],
            ["sitemap", "Sitemap & robots", FileCode2],
          ] as const
        ).map(([k, l, I]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${tab === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            <I className="size-4" /> {l}
          </button>
        ))}
      </div>
      {tab === "pages" && <PagesTab />}
      {tab === "redirects" && <RedirectsTab />}
      {tab === "sitemap" && <SitemapTab />}
    </div>
  );
}

function PagesTab() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Partial<PageSeo> | null>(null);
  const [schemaText, setSchemaText] = useState("");
  const [schemaError, setSchemaError] = useState<string | null>(null);
  const parsedSchema = (() => {
    if (!schemaText.trim()) return null;
    try {
      return JSON.parse(schemaText);
    } catch {
      return null;
    }
  })();
  // Validate JSON as the admin types (debounced by React batching).
  const onSchemaChange = (v: string) => {
    setSchemaText(v);
    if (!v.trim()) {
      setSchemaError(null);
      return;
    }
    try {
      const j = JSON.parse(v);
      if (typeof j !== "object" || j === null) throw new Error("Root must be an object or array");
      if (!Array.isArray(j) && !("@context" in j)) {
        setSchemaError('Warning: missing "@context" — Google usually requires https://schema.org');
        return;
      }
      setSchemaError(null);
    } catch (e) {
      setSchemaError(e instanceof Error ? e.message : "Invalid JSON");
    }
  };

  const { data: pages } = useQuery({
    queryKey: ["admin-page-seo"],
    queryFn: async () =>
      ((
        await supabase
          .from("page_seo" as never)
          .select("*")
          .order("path")
      ).data ?? []) as PageSeo[],
  });

  const open = (p: Partial<PageSeo> | null) => {
    setEditing(p ?? { robots: "index, follow", twitter_card: "summary_large_image" });
    setSchemaText(p?.schema_json ? JSON.stringify(p.schema_json, null, 2) : "");
    setSchemaError(null);
  };

  const save = async () => {
    if (!editing?.path) {
      toast.error("Path is required");
      return;
    }
    let schema_json: unknown = null;
    if (schemaText.trim()) {
      try {
        schema_json = JSON.parse(schemaText);
      } catch {
        toast.error("Invalid JSON schema");
        return;
      }
    }
    // Server-side JSON-LD validation before persisting.
    if (schemaText.trim()) {
      try {
        const res = await validateJsonLd({ data: { schema: schemaText } });
        if (!res.ok) {
          const msgs = res.issues.filter((i) => i.severity === "error").map((i) => i.message);
          toast.error(`JSON-LD invalid: ${msgs.join("; ")}`);
          return;
        }
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "JSON-LD validation failed");
        return;
      }
    }
    const payload = {
      path: editing.path,
      title: editing.title ?? null,
      description: editing.description ?? null,
      og_title: editing.og_title ?? null,
      og_description: editing.og_description ?? null,
      og_image_url: editing.og_image_url ?? null,
      twitter_card: editing.twitter_card ?? "summary_large_image",
      canonical_url: editing.canonical_url ?? null,
      robots: editing.robots ?? "index, follow",
      schema_json,
      has_draft: false,
    };
    // Capture before-state for audit rollback.
    let before: unknown = null;
    if (editing.id) {
      const { data } = await supabase
        .from("page_seo" as never)
        .select("*")
        .eq("id", editing.id)
        .maybeSingle();
      before = data;
    }
    const { error } = editing.id
      ? await supabase
          .from("page_seo" as never)
          .update(payload as never)
          .eq("id", editing.id)
      : await supabase.from("page_seo" as never).insert(payload as never);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("SEO published");
    await logAdminAction("page_seo.publish", "page_seo", editing.id ?? null, {
      before,
      after: payload,
    });
    await markSaved("page_seo", editing.path);
    setEditing(null);
    qc.invalidateQueries({ queryKey: ["admin-page-seo"] });
    (window as unknown as { __veggiedoorInvalidateSeo?: () => void }).__veggiedoorInvalidateSeo?.();
  };

  const saveDraft = async () => {
    if (!editing?.id || !editing?.path) {
      toast.error("Save the row once, then edit as a draft.");
      return;
    }
    let schema_json: unknown = null;
    if (schemaText.trim()) {
      try {
        schema_json = JSON.parse(schemaText);
      } catch {
        toast.error("Invalid JSON schema");
        return;
      }
    }
    const payload = {
      has_draft: true,
      draft_title: editing.title ?? null,
      draft_description: editing.description ?? null,
      draft_og_title: editing.og_title ?? null,
      draft_og_description: editing.og_description ?? null,
      draft_og_image_url: editing.og_image_url ?? null,
      draft_twitter_card: editing.twitter_card ?? null,
      draft_canonical_url: editing.canonical_url ?? null,
      draft_robots: editing.robots ?? null,
      draft_schema_json: schema_json,
    };
    const { error } = await supabase
      .from("page_seo" as never)
      .update(payload as never)
      .eq("id", editing.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Draft saved — open the page with ?preview=1 to preview");
    await logAdminAction("page_seo.draft", "page_seo", editing.id, { path: editing.path });
    qc.invalidateQueries({ queryKey: ["admin-page-seo"] });
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this SEO override?")) return;
    await supabase
      .from("page_seo" as never)
      .delete()
      .eq("id", id);
    qc.invalidateQueries({ queryKey: ["admin-page-seo"] });
  };

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <button
          onClick={() => open(null)}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          <Plus className="size-4" /> Add page
        </button>
      </div>

      <div className="grid gap-2">
        {(pages ?? []).length === 0 && (
          <div className="rounded-3xl border border-dashed border-border/60 bg-card p-10 text-center">
            <Search className="mx-auto mb-2 size-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              No custom page SEO yet. Add one to override the default meta tags for any path.
            </p>
          </div>
        )}
        {(pages ?? []).map((p) => (
          <div
            key={p.id}
            className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-4"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate font-mono text-sm font-semibold">{p.path}</p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {p.title ?? <em>no title</em>} · robots: {p.robots}
              </p>
            </div>
            <button
              onClick={() => open(p)}
              className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
            >
              Edit
            </button>
            <button
              onClick={() => remove(p.id)}
              className="grid size-8 place-items-center rounded-full text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4">
          <div className="my-8 w-full max-w-3xl rounded-3xl border border-border bg-card p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-serif text-2xl">
                {editing.id ? "Edit SEO" : "New SEO override"}
              </h2>
              <button
                onClick={() => setEditing(null)}
                className="grid size-9 place-items-center rounded-full hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <Field label="Path (e.g. /shop, /about, /product/tomato)">
                  <input
                    value={editing.path ?? ""}
                    onChange={(e) => setEditing({ ...editing, path: e.target.value })}
                    className={input}
                    placeholder="/example"
                  />
                </Field>
              </div>
              <Field label="Meta title (<60 chars)">
                <input
                  value={editing.title ?? ""}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className={input}
                  maxLength={70}
                />
              </Field>
              <Field label="Meta description (<160 chars)">
                <input
                  value={editing.description ?? ""}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className={input}
                  maxLength={170}
                />
              </Field>
              <Field label="OG title">
                <input
                  value={editing.og_title ?? ""}
                  onChange={(e) => setEditing({ ...editing, og_title: e.target.value })}
                  className={input}
                />
              </Field>
              <Field label="OG description">
                <input
                  value={editing.og_description ?? ""}
                  onChange={(e) => setEditing({ ...editing, og_description: e.target.value })}
                  className={input}
                />
              </Field>
              <div className="md:col-span-2">
                <ImageUpload
                  value={editing.og_image_url ?? null}
                  onChange={(u) => setEditing({ ...editing, og_image_url: u })}
                  folder="seo-og"
                  label="OG image (social share)"
                />
              </div>
              <Field label="Twitter card">
                <select
                  value={editing.twitter_card ?? "summary_large_image"}
                  onChange={(e) => setEditing({ ...editing, twitter_card: e.target.value })}
                  className={input}
                >
                  <option>summary</option>
                  <option>summary_large_image</option>
                  <option>app</option>
                  <option>player</option>
                </select>
              </Field>
              <Field label="Canonical URL">
                <input
                  value={editing.canonical_url ?? ""}
                  onChange={(e) => setEditing({ ...editing, canonical_url: e.target.value })}
                  className={input}
                  placeholder="https://veggiedoor.com/…"
                />
              </Field>
              <Field label="Robots">
                <select
                  value={editing.robots ?? "index, follow"}
                  onChange={(e) => setEditing({ ...editing, robots: e.target.value })}
                  className={input}
                >
                  <option>index, follow</option>
                  <option>noindex, follow</option>
                  <option>index, nofollow</option>
                  <option>noindex, nofollow</option>
                </select>
              </Field>
              <div className="md:col-span-2">
                <Field label="JSON-LD schema (paste raw JSON)">
                  <textarea
                    rows={8}
                    value={schemaText}
                    onChange={(e) => onSchemaChange(e.target.value)}
                    className={`${input} font-mono text-xs`}
                    placeholder='{"@context":"https://schema.org","@type":"WebPage",…}'
                  />
                </Field>
                {schemaText.trim() && (
                  <p
                    className={`mt-1 text-xs ${schemaError ? "text-destructive" : "text-emerald-600 dark:text-emerald-400"}`}
                  >
                    {schemaError ?? "✓ Valid JSON-LD"}
                  </p>
                )}
                <SeoLivePreview editing={editing} schema={parsedSchema} />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={() => setEditing(null)}
                className="rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted"
              >
                Cancel
              </button>
              {editing.id && (
                <button
                  onClick={saveDraft}
                  className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted"
                  title="Save changes as a draft — preview with ?preview=1"
                >
                  Save draft
                </button>
              )}
              <button
                onClick={save}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                <Save className="size-4" /> Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function RedirectsTab() {
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Partial<Redirect>>({ status_code: 301, is_active: true });

  const { data: redirects } = useQuery({
    queryKey: ["admin-redirects"],
    queryFn: async () =>
      ((
        await supabase
          .from("redirects" as never)
          .select("*")
          .order("from_path")
      ).data ?? []) as Redirect[],
  });

  const add = async () => {
    if (!draft.from_path || !draft.to_path) {
      toast.error("Both paths required");
      return;
    }
    const { error } = await supabase
      .from("redirects" as never)
      .insert({
        from_path: draft.from_path,
        to_path: draft.to_path,
        status_code: draft.status_code ?? 301,
        is_active: draft.is_active ?? true,
      } as never);
    if (error) {
      toast.error(error.message);
      return;
    }
    setDraft({ status_code: 301, is_active: true });
    qc.invalidateQueries({ queryKey: ["admin-redirects"] });
    (window as unknown as { __veggiedoorInvalidateSeo?: () => void }).__veggiedoorInvalidateSeo?.();
  };

  const toggle = async (r: Redirect) => {
    await supabase
      .from("redirects" as never)
      .update({ is_active: !r.is_active } as never)
      .eq("id", r.id);
    qc.invalidateQueries({ queryKey: ["admin-redirects"] });
    (window as unknown as { __veggiedoorInvalidateSeo?: () => void }).__veggiedoorInvalidateSeo?.();
  };

  const remove = async (id: string) => {
    await supabase
      .from("redirects" as never)
      .delete()
      .eq("id", id);
    qc.invalidateQueries({ queryKey: ["admin-redirects"] });
    (window as unknown as { __veggiedoorInvalidateSeo?: () => void }).__veggiedoorInvalidateSeo?.();
  };

  return (
    <div>
      <div className="mb-4 rounded-2xl border border-border/60 bg-card p-4">
        <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Add redirect</p>
        <div className="grid gap-2 md:grid-cols-[1fr,1fr,110px,110px,auto]">
          <input
            placeholder="From /old"
            value={draft.from_path ?? ""}
            onChange={(e) => setDraft({ ...draft, from_path: e.target.value })}
            className={input}
          />
          <input
            placeholder="To /new"
            value={draft.to_path ?? ""}
            onChange={(e) => setDraft({ ...draft, to_path: e.target.value })}
            className={input}
          />
          <select
            value={draft.status_code ?? 301}
            onChange={(e) => setDraft({ ...draft, status_code: Number(e.target.value) })}
            className={input}
          >
            <option value={301}>301</option>
            <option value={302}>302</option>
            <option value={307}>307</option>
            <option value={308}>308</option>
          </select>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={draft.is_active ?? true}
              onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })}
            />{" "}
            Active
          </label>
          <button
            onClick={add}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            <Plus className="size-4" /> Add
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border border-border/60 bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-3 text-left">From</th>
              <th className="p-3 text-left">To</th>
              <th className="p-3">Code</th>
              <th className="p-3">Active</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {(redirects ?? []).map((r) => (
              <tr key={r.id}>
                <td className="p-3 font-mono text-xs">{r.from_path}</td>
                <td className="p-3 font-mono text-xs">{r.to_path}</td>
                <td className="p-3 text-center">{r.status_code}</td>
                <td className="p-3 text-center">
                  <button
                    onClick={() => toggle(r)}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${r.is_active ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"}`}
                  >
                    {r.is_active ? "ON" : "OFF"}
                  </button>
                </td>
                <td className="p-3 text-right">
                  <button
                    onClick={() => remove(r.id)}
                    className="text-destructive hover:underline text-xs"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {(redirects ?? []).length === 0 && (
              <tr>
                <td colSpan={5} className="p-10 text-center text-sm text-muted-foreground">
                  No redirects yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SitemapTab() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="rounded-3xl border border-border/60 bg-card p-5">
        <h3 className="mb-2 font-serif text-xl">Sitemap</h3>
        <p className="text-sm text-muted-foreground">
          Your dynamic sitemap is generated from all published products, categories, and pages.
        </p>
        <a
          href="/sitemap.xml"
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted"
        >
          <Globe className="size-4" /> View /sitemap.xml
        </a>
      </div>
      <div className="rounded-3xl border border-border/60 bg-card p-5">
        <h3 className="mb-2 font-serif text-xl">robots.txt</h3>
        <p className="text-sm text-muted-foreground">
          Controls how search engines crawl your site.
        </p>
        <a
          href="/robots.txt"
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted"
        >
          <FileCode2 className="size-4" /> View /robots.txt
        </a>
      </div>
      <div className="md:col-span-2">
        <SearchConsolePanel />
      </div>
    </div>
  );
}

/**
 * Google Search Console workflow: pick a verified property, view its
 * currently-submitted sitemaps, resubmit /sitemap.xml, and inspect any
 * URL's live indexing status. Fully admin-gated on the server side.
 */
function SearchConsolePanel() {
  const listSites = useServerFn(listSearchConsoleSites);
  const listMaps = useServerFn(listSearchConsoleSitemaps);
  const submit = useServerFn(submitSearchConsoleSitemap);
  const inspect = useServerFn(inspectSearchConsoleUrl);

  const [sites, setSites] = useState<GscSite[]>([]);
  const [siteUrl, setSiteUrl] = useState<string>("");
  const [sitemaps, setSitemaps] = useState<GscSitemap[]>([]);
  const [loadingSites, setLoadingSites] = useState(false);
  const [loadingMaps, setLoadingMaps] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inspectUrl, setInspectUrlValue] = useState<string>(
    typeof window !== "undefined" ? `${window.location.origin}/` : "",
  );
  const [inspectResult, setInspectResult] = useState<string | null>(null);

  const loadSites = async () => {
    setLoadingSites(true);
    setError(null);
    try {
      const { sites } = await listSites();
      setSites(sites);
      if (sites.length > 0 && !siteUrl) setSiteUrl(sites[0].siteUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingSites(false);
    }
  };

  const loadSitemaps = async (url: string) => {
    if (!url) return;
    setLoadingMaps(true);
    try {
      const { sitemaps } = await listMaps({ data: { siteUrl: url } });
      setSitemaps(sitemaps);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingMaps(false);
    }
  };

  useEffect(() => {
    loadSites();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (siteUrl) loadSitemaps(siteUrl);
  }, [siteUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  const submitCurrent = async () => {
    if (!siteUrl) return;
    setSubmitting(true);
    setError(null);
    try {
      const origin = siteUrl.startsWith("sc-domain:")
        ? `https://${siteUrl.replace("sc-domain:", "")}`
        : siteUrl.replace(/\/$/, "");
      const feedpath = `${origin}/sitemap.xml`;
      await submit({ data: { siteUrl, feedpath } });
      await logAdminAction("gsc.sitemap.submit", "sitemap", feedpath);
      toast.success("Sitemap submitted to Google");
      await loadSitemaps(siteUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const runInspect = async () => {
    if (!siteUrl || !inspectUrl) return;
    setInspecting(true);
    setInspectResult(null);
    try {
      const res = await inspect({ data: { siteUrl, inspectionUrl: inspectUrl } });
      const idx = res.inspectionResult?.indexStatusResult;
      setInspectResult(
        idx
          ? `${idx.verdict ?? "?"} · ${idx.coverageState ?? "?"}${idx.lastCrawlTime ? ` · last crawl ${new Date(idx.lastCrawlTime).toLocaleString()}` : ""}`
          : "No indexing data returned.",
      );
    } catch (err) {
      setInspectResult(err instanceof Error ? err.message : String(err));
    } finally {
      setInspecting(false);
    }
  };

  return (
    <div data-testid="gsc-panel" className="rounded-3xl border border-border/60 bg-card p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="font-serif text-xl">Google Search Console</h3>
          <p className="text-sm text-muted-foreground">
            Submit sitemaps and inspect the live indexing state of any URL.
          </p>
        </div>
        <button
          onClick={loadSites}
          disabled={loadingSites}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted disabled:opacity-50"
        >
          {loadingSites ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <RefreshCw className="size-3.5" />
          )}{" "}
          Refresh
        </button>
      </div>

      {error && (
        <div
          data-testid="gsc-error"
          className="mb-3 rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {error}
        </div>
      )}

      {sites.length === 0 ? (
        <p className="rounded-xl bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          {loadingSites
            ? "Loading verified properties…"
            : "No verified Search Console properties available for the connected Google account."}
        </p>
      ) : (
        <label className="mb-4 block">
          <span className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
            Property
          </span>
          <select
            data-testid="gsc-site-select"
            value={siteUrl}
            onChange={(e) => setSiteUrl(e.target.value)}
            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
          >
            {sites.map((s) => (
              <option key={s.siteUrl} value={s.siteUrl}>
                {s.siteUrl} · {s.permissionLevel}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="mb-4 rounded-2xl border border-border/50 bg-background/40 p-4">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h4 className="text-sm font-semibold">Submitted sitemaps</h4>
          <button
            data-testid="gsc-submit-sitemap"
            onClick={submitCurrent}
            disabled={!siteUrl || submitting}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Send className="size-3.5" />
            )}{" "}
            Submit /sitemap.xml
          </button>
        </div>
        {loadingMaps ? (
          <p className="text-xs text-muted-foreground">Loading…</p>
        ) : sitemaps.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No sitemaps submitted yet for this property.
          </p>
        ) : (
          <ul data-testid="gsc-sitemap-list" className="divide-y divide-border/40 text-xs">
            {sitemaps.map((sm) => (
              <li key={sm.path} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <a
                  href={sm.path}
                  target="_blank"
                  rel="noreferrer"
                  className="truncate font-mono text-primary hover:underline"
                >
                  {sm.path}
                </a>
                <span className="text-muted-foreground">
                  {sm.lastSubmitted
                    ? `submitted ${new Date(sm.lastSubmitted).toLocaleDateString()}`
                    : "—"}
                  {sm.errors && Number(sm.errors) > 0 ? ` · ${sm.errors} errors` : ""}
                  {sm.warnings && Number(sm.warnings) > 0 ? ` · ${sm.warnings} warnings` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-2xl border border-border/50 bg-background/40 p-4">
        <h4 className="mb-2 text-sm font-semibold">Inspect URL indexing</h4>
        <div className="flex flex-wrap items-center gap-2">
          <input
            data-testid="gsc-inspect-input"
            type="url"
            value={inspectUrl}
            onChange={(e) => setInspectUrlValue(e.target.value)}
            placeholder="https://www.veggiedoor.com/"
            className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
          />
          <button
            data-testid="gsc-inspect-run"
            onClick={runInspect}
            disabled={!siteUrl || !inspectUrl || inspecting}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted disabled:opacity-50"
          >
            {inspecting ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Search className="size-3.5" />
            )}{" "}
            Inspect
          </button>
        </div>
        {inspectResult && (
          <p
            data-testid="gsc-inspect-result"
            className="mt-2 rounded-xl bg-muted/40 px-3 py-2 text-xs"
          >
            {inspectResult}
          </p>
        )}
      </div>
    </div>
  );
}

const input =
  "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary";
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  );
}

/**
 * Live preview of the rendered SEO tags for the currently-edited row.
 * Shows the final <title>, meta description, OG/Twitter tags, canonical,
 * and JSON-LD script as they would appear in the storefront <head>.
 */
function SeoLivePreview({
  editing,
  schema,
}: {
  editing: Partial<PageSeo> | null;
  schema: unknown;
}) {
  if (!editing) return null;
  const t = editing.title || "(default title)";
  const d = editing.description || "(default description)";
  const ogt = editing.og_title || t;
  const ogd = editing.og_description || d;
  const img = editing.og_image_url || "";
  const canon = editing.canonical_url || "";
  const robots = editing.robots || "index, follow";
  const twc = editing.twitter_card || "summary_large_image";
  return (
    <div className="mt-4 rounded-2xl border border-border/60 bg-muted/30 p-4">
      <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
        Rendered head tags (live preview)
      </p>
      <pre className="overflow-x-auto whitespace-pre-wrap break-all text-[11px] leading-relaxed text-foreground/80">
        {`<title>${escape(t)}</title>
<meta name="description" content="${escape(d)}" />
<meta name="robots" content="${escape(robots)}" />
<meta property="og:title" content="${escape(ogt)}" />
<meta property="og:description" content="${escape(ogd)}" />
${img ? `<meta property="og:image" content="${escape(img)}" />\n` : ""}${canon ? `<meta property="og:url" content="${escape(canon)}" />\n<link rel="canonical" href="${escape(canon)}" />\n` : ""}<meta name="twitter:card" content="${escape(twc)}" />
<meta name="twitter:title" content="${escape(ogt)}" />
<meta name="twitter:description" content="${escape(ogd)}" />
${img ? `<meta name="twitter:image" content="${escape(img)}" />\n` : ""}${schema ? `<script type="application/ld+json">\n${escape(JSON.stringify(schema, null, 2))}\n</script>` : ""}`}
      </pre>
      {img && (
        <div className="mt-3">
          <p className="mb-1 text-[10px] font-bold uppercase text-muted-foreground">
            Social share preview
          </p>
          <img src={img} alt="" className="max-h-40 rounded-lg border border-border object-cover" />
        </div>
      )}
    </div>
  );
}

function escape(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
