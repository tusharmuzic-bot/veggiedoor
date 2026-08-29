import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ImageOff,
  Copy,
  Search as SearchIcon,
} from "lucide-react";
import { toast } from "sonner";
import { auditCatalog } from "@/lib/catalog-audit.functions";
import type { CatalogAuditReport, CatalogIssue, IssueKind } from "@/lib/catalog-audit.server";

export const Route = createFileRoute("/admin/catalog-audit")({
  component: CatalogAuditPage,
  head: () => ({
    meta: [
      { title: "Catalogue Audit · VeggieDoor Admin" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

const KIND_LABEL: Record<IssueKind, string> = {
  missing_image: "Missing image",
  unresolved_asset: "Asset not in build",
  broken_url: "Image URL broken",
  not_an_image: "Not an image",
  missing_storage_object: "Storage file missing",
  duplicate_image: "Duplicate image",
  duplicate_slug: "Duplicate slug",
  duplicate_sku: "Duplicate SKU",
  unsearchable: "Not searchable",
  missing_category: "No category",
};

const KIND_ICON: Partial<Record<IssueKind, typeof ImageOff>> = {
  missing_image: ImageOff,
  unresolved_asset: ImageOff,
  broken_url: ImageOff,
  not_an_image: ImageOff,
  missing_storage_object: ImageOff,
  duplicate_image: Copy,
  duplicate_slug: Copy,
  duplicate_sku: Copy,
  unsearchable: SearchIcon,
  missing_category: AlertTriangle,
};

function CatalogAuditPage() {
  const [report, setReport] = useState<CatalogAuditReport | null>(null);
  const [activeOnly, setActiveOnly] = useState(true);
  const [filter, setFilter] = useState<"all" | "error" | "warning">("all");

  const run = useMutation({
    mutationFn: async () => auditCatalog({ data: { activeOnly } }),
    onSuccess: (r) => {
      setReport(r);
      if (r.errorCount === 0 && r.warningCount === 0) toast.success("Catalogue is clean");
      else toast.warning(`${r.errorCount} blocking issue(s), ${r.warningCount} warning(s)`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const issues = (report?.issues ?? []).filter((i) => filter === "all" || i.severity === filter);
  const grouped = issues.reduce<Record<string, CatalogIssue[]>>((acc, i) => {
    const key = `${i.entity}:${i.recordId}`;
    (acc[key] ??= []).push(i);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl tracking-tight">Catalogue Audit</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Verifies every product and category image, finds duplicate records and flags products
            shoppers cannot search for. Publishing is blocked while a product has blocking issues.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <input
              type="checkbox"
              checked={activeOnly}
              onChange={(e) => setActiveOnly(e.target.checked)}
            />
            Live records only
          </label>
          <button
            type="button"
            onClick={() => run.mutate()}
            disabled={run.isPending}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {run.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <RefreshCw className="size-4" />
            )}
            Run full audit
          </button>
        </div>
      </header>

      {report && (
        <div className="grid gap-3 sm:grid-cols-4">
          <Stat label="Products checked" value={report.checkedProducts} />
          <Stat label="Categories checked" value={report.checkedCategories} />
          <Stat label="Blocking issues" value={report.errorCount} tone="error" />
          <Stat label="Warnings" value={report.warningCount} tone="warn" />
        </div>
      )}

      {report && report.errorCount > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-4">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
          <div className="text-sm">
            <p className="font-semibold text-destructive">Publishing is blocked</p>
            <p className="text-muted-foreground">
              {report.errorCount} record(s) have blocking problems. Fix them in{" "}
              <Link to="/admin/products" className="font-semibold underline">
                Products
              </Link>{" "}
              or{" "}
              <Link to="/admin/categories" className="font-semibold underline">
                Categories
              </Link>
              , then re-run the audit.
            </p>
          </div>
        </div>
      )}

      {report && report.issues.length === 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4 text-sm">
          <CheckCircle2 className="size-5 text-primary" />
          <span>
            Every image resolves, no duplicates, and all products are searchable. Last run{" "}
            {new Date(report.generatedAt).toLocaleString()}.
          </span>
        </div>
      )}

      {report && report.issues.length > 0 && (
        <>
          <div className="flex gap-2">
            {(["all", "error", "warning"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${
                  filter === f ? "bg-primary text-primary-foreground" : "border border-border"
                }`}
              >
                {f === "all" ? `All (${report.issues.length})` : f}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {Object.entries(grouped).map(([key, rows]) => (
              <div key={key} className="rounded-2xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{rows[0].name}</p>
                    <p className="text-xs text-muted-foreground">
                      {rows[0].entity} · {rows[0].slug}
                    </p>
                  </div>
                  <Link
                    to={rows[0].entity === "product" ? "/admin/products" : "/admin/categories"}
                    className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                  >
                    Open in CMS
                  </Link>
                </div>
                <ul className="mt-3 space-y-2">
                  {rows.map((i, idx) => {
                    const Icon = KIND_ICON[i.kind] ?? AlertTriangle;
                    return (
                      <li key={idx} className="flex items-start gap-2 text-sm">
                        <Icon
                          className={`mt-0.5 size-4 shrink-0 ${
                            i.severity === "error" ? "text-destructive" : "text-amber-500"
                          }`}
                        />
                        <div>
                          <span className="font-semibold">{KIND_LABEL[i.kind]}</span>{" "}
                          <span className="text-muted-foreground">({i.field})</span>
                          <p className="text-muted-foreground">{i.message}</p>
                          {i.detail && (
                            <p className="break-all font-mono text-[11px] text-muted-foreground/80">
                              {i.detail}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </>
      )}

      {!report && !run.isPending && (
        <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Run the audit to check every image URL, storage path, duplicate and search entry.
        </p>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "error" | "warn";
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p
        className={`mt-1 font-serif text-3xl ${
          tone === "error" && value > 0
            ? "text-destructive"
            : tone === "warn" && value > 0
              ? "text-amber-500"
              : ""
        }`}
      >
        {value}
      </p>
    </div>
  );
}
