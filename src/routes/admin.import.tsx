import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import Papa from "papaparse";
import {
  Upload,
  Download,
  FileSpreadsheet,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Package,
  LayoutGrid,
  ShieldAlert,
  CalendarClock,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { validateRows, buildErrorReport, downloadCsv, type CsvMode } from "@/lib/csv-validation";
import { ImportHistory } from "@/components/admin/ImportHistory";
import { logAdminAction } from "@/lib/admin-audit";
import { buildPlan, type Plan } from "@/lib/csv-plan";
import { ImportPlanModal } from "@/components/admin/ImportPlanModal";
import { ScheduledImports } from "@/components/admin/ScheduledImports";
import { scheduleImport } from "@/lib/import-scheduler";
import { useAdminRoles } from "@/hooks/use-admin-roles";
import { canPerform } from "@/lib/admin-permissions";

export const Route = createFileRoute("/admin/import")({
  component: BulkImport,
  head: () => ({
    meta: [{ title: "Bulk import · Admin" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});

type Mode = CsvMode;

type RowResult = { row: number; status: "ok" | "error"; message?: string; slug?: string };

const PRODUCT_TEMPLATE = [
  "slug,name,category_slug,description,price_per_unit,mrp,discount_price,unit,base_weight_grams,stock,sku,barcode,is_organic,is_active,is_featured,is_bestseller,is_seasonal,image_url,gallery,tags,short_description,origin,shelf_life,emoji,sort_order",
  "cherry-tomatoes,Cherry Tomatoes,vegetables,Sweet vine-ripened cherry tomatoes,80,120,70,kg,500,150,VD-TOM-01,,false,true,true,false,false,https://example.com/tom.jpg,https://ex.com/1.jpg|https://ex.com/2.jpg,sweet|salad|vine,Vine-ripened & juicy,India,5 days,🍅,10",
];
const CATEGORY_TEMPLATE = [
  "slug,name,description,short_description,hero_image_url,emoji,gradient,sort_order,is_active",
  "leafy-greens,Leafy Greens,Nutrient-dense leafy vegetables,Farm-fresh leaves,https://example.com/leaf.jpg,🥬,from-green-500 to-emerald-600,10,true",
];

function BulkImport() {
  const qc = useQueryClient();
  const { roles } = useAdminRoles();
  const allowCommit = canPerform(roles, "import.commit");
  const allowSchedule = canPerform(roles, "import.schedule");
  const [mode, setMode] = useState<Mode>("products");
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<RowResult[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const [planOpen, setPlanOpen] = useState(false);
  const [planLoading, setPlanLoading] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [scheduleAt, setScheduleAt] = useState<string>("");

  const { data: categories } = useQuery({
    queryKey: ["admin-categories-min"],
    queryFn: async () => {
      const { data } = await supabase.from("categories").select("id,slug,name").order("name");
      return (data ?? []) as { id: string; slug: string; name: string }[];
    },
  });

  const catBySlug = new Map((categories ?? []).map((c) => [c.slug, c.id]));
  const knownCategorySlugs = useMemo(
    () => new Set((categories ?? []).map((c) => c.slug)),
    [categories],
  );

  const validation = useMemo(
    () => (rows.length ? validateRows(rows, mode, { knownCategorySlugs }) : []),
    [rows, mode, knownCategorySlugs],
  );
  const validationErrors = validation.filter((v) => Object.keys(v.errors).length > 0);
  const canImport = rows.length > 0 && validationErrors.length === 0;

  /** Convert a raw CSV row into the same payload we'd upsert. */
  const buildPayload = (r: Record<string, string>): Record<string, unknown> => {
    if (mode === "products") {
      const catSlug = str(r.category_slug);
      const category_id = catSlug ? (catBySlug.get(catSlug) ?? null) : null;
      return {
        slug: str(r.slug),
        name: str(r.name),
        category_id,
        description: str(r.description) ?? null,
        short_description: str(r.short_description) ?? null,
        price_per_unit: num(r.price_per_unit) ?? 0,
        mrp: num(r.mrp) ?? null,
        discount_price: num(r.discount_price) ?? null,
        unit: str(r.unit) ?? "kg",
        base_weight_grams: num(r.base_weight_grams) ?? 500,
        stock: num(r.stock) ?? 0,
        sku: str(r.sku) ?? null,
        barcode: str(r.barcode) ?? null,
        is_organic: boolish(r.is_organic) ?? false,
        is_active: boolish(r.is_active) ?? true,
        is_featured: boolish(r.is_featured) ?? false,
        is_bestseller: boolish(r.is_bestseller) ?? false,
        is_seasonal: boolish(r.is_seasonal) ?? false,
        image_url: str(r.image_url) ?? null,
        gallery: arr(r.gallery) ?? null,
        tags: arr(r.tags) ?? null,
        origin: str(r.origin) ?? null,
        shelf_life: str(r.shelf_life) ?? null,
        emoji: str(r.emoji) ?? null,
        sort_order: num(r.sort_order) ?? 0,
      };
    }
    return {
      slug: str(r.slug),
      name: str(r.name),
      description: str(r.description) ?? null,
      short_description: str(r.short_description) ?? null,
      hero_image_url: str(r.hero_image_url) ?? null,
      emoji: str(r.emoji) ?? null,
      gradient: str(r.gradient) ?? null,
      sort_order: num(r.sort_order) ?? 0,
      is_active: boolish(r.is_active) ?? true,
    };
  };

  const runDryRun = async () => {
    if (!canImport) return;
    setPlanOpen(true);
    setPlanLoading(true);
    setPlan(null);
    try {
      const payloadRows = rows.map((r, index) => ({ index, payload: buildPayload(r) }));
      const p = await buildPlan(mode, payloadRows);
      setPlan(p);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Dry run failed");
      setPlanOpen(false);
    } finally {
      setPlanLoading(false);
    }
  };

  const parseFile = (file: File) => {
    setFileName(file.name);
    setResults([]);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase().replace(/\s+/g, "_"),
      complete: (res) => {
        setRows(res.data);
        toast.success(`Parsed ${res.data.length} row(s)`);
      },
      error: (err) => toast.error(`Parse failed: ${err.message}`),
    });
  };

  const loadInlineRows = (next: Record<string, string>[], nextMode: string, nextName: string) => {
    if (nextMode !== mode) setMode(nextMode as Mode);
    setRows(next);
    setFileName(nextName);
    setResults([]);
    toast.success(`Loaded ${next.length} row(s) for re-run`);
  };

  const downloadPreValidationReport = () => {
    const failed = validationErrors.map((v) => ({
      index: v.index,
      message: Object.entries(v.errors)
        .map(([k, m]) => `${k}: ${m}`)
        .join(" | "),
    }));
    const csv = buildErrorReport(rows, failed);
    downloadCsv(`${mode}-validation-errors.csv`, csv);
  };

  const downloadTemplate = () => {
    const csv = (mode === "products" ? PRODUCT_TEMPLATE : CATEGORY_TEMPLATE).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${mode}-template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const boolish = (v: unknown): boolean | undefined => {
    if (v === undefined || v === null || v === "") return undefined;
    const s = String(v).trim().toLowerCase();
    if (["true", "1", "yes", "y"].includes(s)) return true;
    if (["false", "0", "no", "n"].includes(s)) return false;
    return undefined;
  };
  const num = (v: unknown): number | undefined => {
    if (v === undefined || v === null || v === "") return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  };
  const arr = (v: unknown): string[] | undefined => {
    if (!v) return undefined;
    const s = String(v).trim();
    if (!s) return undefined;
    return s
      .split(/[|;,]/)
      .map((x) => x.trim())
      .filter(Boolean);
  };
  const str = (v: unknown): string | undefined => {
    if (v === undefined || v === null) return undefined;
    const s = String(v).trim();
    return s === "" ? undefined : s;
  };

  const runImport = async () => {
    if (!rows.length) return;
    if (!allowCommit) {
      toast.error("You don't have permission to commit imports.");
      return;
    }
    setRunning(true);
    const out: RowResult[] = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      try {
        if (mode === "products") {
          const slug = str(r.slug);
          const name = str(r.name);
          if (!slug || !name) throw new Error("slug and name are required");
          const catSlug = str(r.category_slug);
          if (catSlug && !catBySlug.get(catSlug))
            throw new Error(`Unknown category_slug: ${catSlug}`);
          const payload = buildPayload(r) as Record<string, unknown>;
          if (payload.is_active) payload.published_at = new Date().toISOString();
          const { error } = await supabase
            .from("products")
            .upsert(payload as never, { onConflict: "slug" });
          if (error) throw error;
          out.push({ row: i + 1, status: "ok", slug });
        } else {
          const slug = str(r.slug);
          const name = str(r.name);
          if (!slug || !name) throw new Error("slug and name are required");
          const payload = buildPayload(r);
          const { error } = await supabase
            .from("categories")
            .upsert(payload as never, { onConflict: "slug" });
          if (error) throw error;
          out.push({ row: i + 1, status: "ok", slug });
        }
      } catch (e) {
        out.push({
          row: i + 1,
          status: "error",
          message: e instanceof Error ? e.message : "Failed",
        });
      }
      // Refresh state periodically so users see progress.
      if (i % 10 === 0) setResults([...out]);
    }
    setResults(out);
    const ok = out.filter((r) => r.status === "ok").length;
    const err = out.length - ok;
    if (err === 0) toast.success(`Imported ${ok} row(s)`);
    else toast.warning(`${ok} ok · ${err} failed`);
    // Persist a history run + audit trail.
    const failedRows = out
      .filter((r) => r.status === "error")
      .map((r) => rows[r.row - 1])
      .filter(Boolean);
    const user = (await supabase.auth.getUser()).data.user;
    await supabase.from("import_runs" as never).insert({
      actor_id: user?.id ?? null,
      mode,
      file_name: fileName,
      total: out.length,
      ok_count: ok,
      error_count: err,
      results: out,
      failed_rows: failedRows,
    } as never);
    await logAdminAction("import.run", mode, null, { total: out.length, ok, err, file: fileName });
    qc.invalidateQueries({ queryKey: ["import-runs"] });
    qc.invalidateQueries({
      queryKey: mode === "products" ? ["admin-products"] : ["admin-categories"],
    });
    qc.invalidateQueries({ queryKey: ["public-catalog"] });
    setRunning(false);
    setPlanOpen(false);
  };

  const scheduleRun = () => {
    if (!canImport) return;
    if (!allowSchedule) {
      toast.error("You don't have permission to schedule imports.");
      return;
    }
    if (!scheduleAt) {
      toast.error("Pick a date and time first.");
      return;
    }
    const runAt = new Date(scheduleAt).getTime();
    if (!Number.isFinite(runAt) || runAt <= Date.now() + 30_000) {
      toast.error("Schedule at least 30 seconds in the future.");
      return;
    }
    scheduleImport({ mode, rows, fileName, runAt });
    void logAdminAction("import.schedule", mode, null, {
      runAt: new Date(runAt).toISOString(),
      rows: rows.length,
      file: fileName,
    });
    toast.success(`Import scheduled for ${new Date(runAt).toLocaleString()}`);
    setScheduleAt("");
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-serif text-3xl md:text-4xl">Bulk import</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Upload a CSV to create or update products and categories in one shot. Rows with existing{" "}
          <code>slug</code> are updated in place.
        </p>
      </div>

      <div className="mb-5 inline-flex rounded-full border border-border bg-card p-1">
        {(
          [
            ["products", "Products", Package],
            ["categories", "Categories", LayoutGrid],
          ] as const
        ).map(([k, l, I]) => (
          <button
            key={k}
            onClick={() => {
              setMode(k);
              setRows([]);
              setResults([]);
              setFileName(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold ${mode === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            <I className="size-4" /> {l}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr,1fr]">
        <div className="rounded-3xl border border-border/60 bg-card p-6">
          <h3 className="mb-1 font-serif text-xl">1. Get the template</h3>
          <p className="mb-3 text-sm text-muted-foreground">
            Fill in the sample CSV. Arrays (gallery, tags) use <code>|</code> or <code>,</code>{" "}
            separators. Booleans accept true/false/yes/no/1/0. Products link to categories via{" "}
            <code>category_slug</code>.
          </p>
          <button
            onClick={downloadTemplate}
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted"
          >
            <Download className="size-4" /> Download {mode} template
          </button>

          <div className="my-5 h-px bg-border/60" />

          <h3 className="mb-1 font-serif text-xl">2. Upload your CSV</h3>
          <p className="mb-3 text-sm text-muted-foreground">
            Excel? Save as CSV first (File → Save as → CSV UTF-8).
          </p>
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.[0]) parseFile(e.target.files[0]);
              e.target.value = "";
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              <Upload className="size-4" /> Choose CSV
            </button>
            {fileName && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs">
                <FileSpreadsheet className="size-3.5" /> {fileName} · {rows.length} row
                {rows.length === 1 ? "" : "s"}
              </span>
            )}
          </div>

          <div className="my-5 h-px bg-border/60" />

          <h3 className="mb-1 font-serif text-xl">3. Import</h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              disabled={!canImport || planLoading}
              onClick={runDryRun}
              className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-5 py-2.5 text-sm font-semibold text-primary hover:bg-primary/20 disabled:opacity-50"
            >
              {planLoading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="size-4" />
              )}
              Dry run &amp; preview
            </button>
            <button
              disabled={!canImport || running || !allowCommit}
              onClick={runImport}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              title={
                !allowCommit
                  ? "You don't have permission to commit imports"
                  : !canImport && rows.length
                    ? "Fix validation errors first"
                    : undefined
              }
            >
              {running ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <CheckCircle2 className="size-4" />
              )}
              {running ? "Importing…" : `Import ${rows.length} row${rows.length === 1 ? "" : "s"}`}
            </button>
            {validationErrors.length > 0 && (
              <button
                onClick={downloadPreValidationReport}
                className="inline-flex items-center gap-2 rounded-full border border-amber-500/60 bg-amber-500/10 px-4 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-500/20"
              >
                <Download className="size-4" /> Download error report ({validationErrors.length})
              </button>
            )}
          </div>
          {allowSchedule && (
            <div className="mt-4 rounded-2xl border border-border/60 bg-muted/30 p-3">
              <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <CalendarClock className="size-3.5" /> Schedule for later
              </p>
              <p className="mb-2 text-xs text-muted-foreground">
                Queue this commit to run at a later time. Stays active while you have the admin open
                — closing the browser cancels pending runs.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="datetime-local"
                  value={scheduleAt}
                  onChange={(e) => setScheduleAt(e.target.value)}
                  className="rounded-full border border-border bg-background px-3 py-2 text-sm"
                />
                <button
                  onClick={scheduleRun}
                  disabled={!canImport || !scheduleAt}
                  className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/20 disabled:opacity-50"
                >
                  <CalendarClock className="size-4" /> Schedule import
                </button>
              </div>
            </div>
          )}
          {validationErrors.length > 0 && (
            <div className="mt-4 rounded-2xl border border-amber-500/40 bg-amber-500/5 p-3 text-xs text-amber-900">
              <p className="mb-2 inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider">
                <ShieldAlert className="size-3.5" /> {validationErrors.length} row
                {validationErrors.length === 1 ? "" : "s"} need fixes
              </p>
              <ul className="max-h-40 space-y-1 overflow-y-auto pl-2">
                {validationErrors.slice(0, 20).map((v) => (
                  <li key={v.index}>
                    <span className="font-mono">Row {v.index + 2}</span> —{" "}
                    {Object.entries(v.errors)
                      .map(([k, m]) => `${k}: ${m}`)
                      .join("; ")}
                  </li>
                ))}
                {validationErrors.length > 20 && (
                  <li>…and {validationErrors.length - 20} more (download the report).</li>
                )}
              </ul>
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-border/60 bg-card p-6">
          <h3 className="mb-3 font-serif text-xl">Preview & results</h3>
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Choose a CSV to see a preview of the first rows and column mapping.
            </p>
          ) : (
            <div className="overflow-auto rounded-2xl border border-border/60">
              <table className="w-full text-xs">
                <thead className="bg-muted/60 text-muted-foreground">
                  <tr>
                    <th className="px-2 py-1.5 text-left">#</th>
                    {Object.keys(rows[0])
                      .slice(0, 6)
                      .map((k) => (
                        <th key={k} className="px-2 py-1.5 text-left">
                          {k}
                        </th>
                      ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {rows.slice(0, 8).map((r, i) => (
                    <tr key={i}>
                      <td className="px-2 py-1 text-muted-foreground">{i + 1}</td>
                      {Object.keys(rows[0])
                        .slice(0, 6)
                        .map((k) => (
                          <td key={k} className="max-w-[16ch] truncate px-2 py-1">
                            {r[k] ?? ""}
                          </td>
                        ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length > 8 && (
                <p className="p-2 text-[11px] text-muted-foreground">…and {rows.length - 8} more</p>
              )}
            </div>
          )}

          {results.length > 0 && (
            <div className="mt-4 max-h-80 overflow-y-auto rounded-2xl border border-border/60">
              <table className="w-full text-xs">
                <thead className="bg-muted/60 text-muted-foreground">
                  <tr>
                    <th className="px-2 py-1.5 text-left">Row</th>
                    <th className="px-2 py-1.5 text-left">Slug</th>
                    <th className="px-2 py-1.5 text-left">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {results.map((r) => (
                    <tr key={r.row}>
                      <td className="px-2 py-1">{r.row}</td>
                      <td className="px-2 py-1 font-mono">{r.slug ?? "—"}</td>
                      <td className="px-2 py-1">
                        {r.status === "ok" ? (
                          <span className="inline-flex items-center gap-1 text-primary">
                            <CheckCircle2 className="size-3" /> ok
                          </span>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1 text-destructive"
                            title={r.message}
                          >
                            <AlertTriangle className="size-3" /> {r.message}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="mt-6">
        <ImportHistory onRerun={loadInlineRows} />
      </div>
      <ScheduledImports />

      <ImportPlanModal
        open={planOpen}
        loading={planLoading}
        plan={plan}
        committing={running}
        onCancel={() => setPlanOpen(false)}
        onCommit={runImport}
      />
    </div>
  );
}
