import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, RefreshCcw, Download, History, CheckCircle2, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { downloadCsv, buildErrorReport } from "@/lib/csv-validation";

type Run = {
  id: string;
  actor_id: string | null;
  mode: string;
  file_name: string | null;
  total: number;
  ok_count: number;
  error_count: number;
  results: { row: number; status: "ok" | "error"; slug?: string; message?: string }[];
  failed_rows: Record<string, string>[];
  created_at: string;
};

export function ImportHistory({
  onRerun,
}: {
  onRerun: (rows: Record<string, string>[], mode: string, fileName: string) => void;
}) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["import-runs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("import_runs" as never)
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as unknown as Run[];
    },
  });

  const downloadFailed = (r: Run) => {
    if (!r.failed_rows?.length) return;
    const failed = r.results
      .filter((x) => x.status === "error")
      .map((x, i) => ({ index: i, message: x.message ?? "Failed" }));
    const csv = buildErrorReport(r.failed_rows, failed);
    downloadCsv(`${r.mode}-errors-${r.id.slice(0, 8)}.csv`, csv);
  };

  return (
    <div className="rounded-3xl border border-border/60 bg-card p-6">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="inline-flex items-center gap-2 font-serif text-xl">
          <History className="size-5 text-primary" /> Import history
        </h3>
        <button
          onClick={() => qc.invalidateQueries({ queryKey: ["import-runs"] })}
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          Refresh
        </button>
      </div>
      {q.isLoading ? (
        <div className="grid place-items-center p-8">
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
        </div>
      ) : !q.data?.length ? (
        <p className="text-sm text-muted-foreground">
          No imports yet — your CSV runs will appear here.
        </p>
      ) : (
        <ul className="divide-y divide-border/60">
          {q.data.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
              <span
                className={`grid size-8 place-items-center rounded-full ${r.error_count === 0 ? "bg-primary/10 text-primary" : "bg-amber-500/15 text-amber-700"}`}
              >
                {r.error_count === 0 ? (
                  <CheckCircle2 className="size-4" />
                ) : (
                  <AlertTriangle className="size-4" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">
                  {r.mode} · {r.file_name ?? "unnamed.csv"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {new Date(r.created_at).toLocaleString()} · {r.total} rows · {r.ok_count} ok ·{" "}
                  {r.error_count} failed
                </p>
              </div>
              {r.error_count > 0 && r.failed_rows?.length > 0 && (
                <>
                  <button
                    onClick={() => downloadFailed(r)}
                    className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                  >
                    <Download className="size-3" /> Failed rows CSV
                  </button>
                  <button
                    onClick={() =>
                      onRerun(r.failed_rows, r.mode, `retry-${r.file_name ?? "import.csv"}`)
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
                  >
                    <RefreshCcw className="size-3" /> Re-run failed
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
