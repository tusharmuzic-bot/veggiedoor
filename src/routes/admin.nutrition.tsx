import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { CheckCircle2, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  fillProductNutrition,
  nutritionCoverage,
  type NutritionCoverageRow,
} from "@/lib/product-nutrition.functions";

export const Route = createFileRoute("/admin/nutrition")({
  component: AdminNutrition,
  head: () => ({
    meta: [
      { title: "Nutrition Coverage · VeggieDoor Admin" },
      { name: "description", content: "Spot products with incomplete nutrition charts." },
      { property: "og:title", content: "Nutrition Coverage · VeggieDoor Admin" },
      { property: "og:description", content: "Spot products with incomplete nutrition charts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

function AdminNutrition() {
  const qc = useQueryClient();
  const [onlyIncomplete, setOnlyIncomplete] = useState(true);

  const q = useQuery({
    queryKey: ["admin-nutrition-coverage"],
    queryFn: () => nutritionCoverage(),
  });

  const fill = useMutation({
    mutationFn: async (productId: string) =>
      fillProductNutrition({ data: { productId, force: true } }),
    onSuccess: () => {
      toast.success("Nutrition chart generated");
      void qc.invalidateQueries({ queryKey: ["admin-nutrition-coverage"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const rows: NutritionCoverageRow[] = onlyIncomplete
    ? (q.data?.incomplete ?? [])
    : (q.data?.rows ?? []);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl tracking-tight">Nutrition Coverage</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Every product should have a nutrition chart, health benefits, cooking tips, storage and
            shelf life. Generate what is missing here, then fine-tune any value by hand in the
            product editor.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void q.refetch()}
          disabled={q.isFetching}
          className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-60"
        >
          {q.isFetching ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <RefreshCw className="size-4" />
          )}
          Refresh
        </button>
      </header>

      {q.data && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Products" value={q.data.total} />
          <Stat label="Fully complete" value={q.data.complete} />
          <Stat label="No chart at all" value={q.data.noChart} tone={q.data.noChart > 0} />
        </div>
      )}

      <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
        <input
          type="checkbox"
          checked={onlyIncomplete}
          onChange={(e) => setOnlyIncomplete(e.target.checked)}
        />
        Show only products that still need work
      </label>

      {q.isLoading && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading products…
        </p>
      )}
      {q.error && <p className="text-sm text-destructive">{(q.error as Error).message}</p>}

      {q.data && rows.length === 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4 text-sm">
          <CheckCircle2 className="size-5 text-primary" />
          Every product has a complete nutrition chart.
        </div>
      )}

      <div className="space-y-3">
        {rows.map((r) => (
          <div
            key={r.id}
            className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-border bg-card p-4"
          >
            <div className="min-w-0">
              <p className="font-semibold">
                {r.name}
                {!r.isActive && (
                  <span className="ml-2 rounded-full border border-border px-2 py-0.5 text-[10px] uppercase text-muted-foreground">
                    hidden
                  </span>
                )}
              </p>
              <p className="text-xs text-muted-foreground">
                {r.nutrientCount} nutrients · {r.benefitCount} benefits · {r.tipCount} cooking tips
              </p>
              {r.missing.length > 0 && (
                <p className="mt-1 text-xs text-amber-600 dark:text-amber-500">
                  Missing: {r.missing.join(", ")}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/admin/products"
                search={{ q: r.slug } as never}
                className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
              >
                Edit by hand
              </Link>
              <button
                type="button"
                onClick={() => fill.mutate(r.id)}
                disabled={fill.isPending}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-60"
              >
                {fill.isPending && fill.variables === r.id ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Sparkles className="size-3.5" />
                )}
                Generate with AI
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: boolean }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`mt-1 font-serif text-3xl ${tone ? "text-amber-500" : ""}`}>{value}</p>
    </div>
  );
}
