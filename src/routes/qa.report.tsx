import { createFileRoute, notFound } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";

export const Route = createFileRoute("/qa/report")({
  ssr: false,
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  head: () => ({
    meta: [
      { title: "QA run report · VeggieDoor" },
      {
        name: "description",
        content:
          "Internal QA viewer for the VeggieDoor account-centre end-to-end matrix: per-page pass/fail, flaky steps and screenshots.",
      },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "QA run report · VeggieDoor" },
      {
        property: "og:description",
        content:
          "Per-page pass/fail, flaky steps and screenshots from the latest account-centre QA run.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: QaReportPage,
});

type Check = "pass" | "fail" | "skip";
type FlakyStep = { step: string; attempts: number; reason: string };
type QaPage = {
  route: string;
  slug: string;
  label: string;
  status: "pass" | "fail";
  checks: Record<string, Check>;
  durationMs: number | null;
  flaky: FlakyStep[];
  notes: string[];
  apiErrors: string[];
  consoleErrors: string[];
  screenshot: string | null;
};
type QaReport = {
  generatedAt: string;
  baseUrl: string;
  partial: boolean;
  routeFilter: string[];
  summary: {
    pagesTested: number;
    pagesFailed: number;
    pagesFlaky: number;
    totalDurationMs: number;
    status: "pass" | "fail" | "skip";
    skipReason?: string;
  };
  pages: QaPage[];
};

const COLUMNS = ["load", "save", "persistence", "sync", "api", "console"] as const;

function Icon({ value }: { value?: Check }) {
  const map: Record<string, { label: string; className: string }> = {
    pass: { label: "Pass", className: "bg-primary/15 text-primary" },
    fail: { label: "Fail", className: "bg-destructive/15 text-destructive" },
    skip: { label: "Skip", className: "bg-muted text-muted-foreground" },
  };
  const m = map[value ?? "skip"] ?? map.skip;
  return (
    <span className={`rounded px-2 py-0.5 text-[11px] font-medium ${m.className}`}>{m.label}</span>
  );
}

function QaReportPage() {
  const [report, setReport] = useState<QaReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "fail" | "flaky">("all");

  useEffect(() => {
    fetch("/qa-report/qa-report.json", { cache: "no-store" })
      .then((res) => {
        if (!res.ok)
          throw new Error(`No published report (${res.status}). Run \`npm run qa\` first.`);
        return res.json() as Promise<QaReport>;
      })
      .then(setReport)
      .catch((err: Error) => setError(err.message));
  }, []);

  const pages = useMemo(() => {
    if (!report) return [];
    if (filter === "fail") return report.pages.filter((p) => p.status === "fail");
    if (filter === "flaky") return report.pages.filter((p) => p.flaky.length > 0);
    return report.pages;
  }, [report, filter]);

  return (
    <main className="mx-auto max-w-5xl px-6 py-16">
      <h1 className="text-3xl font-semibold">QA run report</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Latest local account-centre matrix run from <code>npm run qa:report</code>.
      </p>

      {error && (
        <p className="mt-6 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </p>
      )}
      {!report && !error && <p className="mt-6 text-sm text-muted-foreground">Loading report…</p>}

      {report && (
        <>
          <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Status", report.summary.status.toUpperCase()],
              ["Pages", String(report.summary.pagesTested)],
              ["Failing", String(report.summary.pagesFailed)],
              ["Flaky", String(report.summary.pagesFlaky)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-border p-3">
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="text-lg font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          {report.summary.skipReason && (
            <p className="mt-3 text-sm text-muted-foreground">{report.summary.skipReason}</p>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            {new Date(report.generatedAt).toLocaleString()} · {report.baseUrl}
            {report.partial
              ? ` · partial run (${report.routeFilter.join(", ")})`
              : " · full matrix"}
          </p>

          <div className="mt-6 flex gap-2">
            {(["all", "fail", "flaky"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-md border border-border px-3 py-1.5 text-sm ${
                  filter === f ? "bg-primary text-primary-foreground" : ""
                }`}
              >
                {f === "all" ? "All pages" : f === "fail" ? "Failing" : "Flaky"}
              </button>
            ))}
          </div>

          <div className="mt-6 space-y-3">
            {pages.map((p) => (
              <article key={p.route} className="rounded-xl border border-border p-4">
                <button
                  type="button"
                  onClick={() => setOpen(open === p.route ? null : p.route)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 text-left"
                >
                  <span>
                    <span className="font-medium">{p.label}</span>{" "}
                    <code className="text-xs text-muted-foreground">{p.route}</code>
                  </span>
                  <span className="flex flex-wrap gap-1">
                    {COLUMNS.map((c) => (
                      <span
                        key={c}
                        className="flex items-center gap-1 text-[11px] text-muted-foreground"
                      >
                        {c}
                        <Icon value={p.checks[c]} />
                      </span>
                    ))}
                  </span>
                </button>

                {open === p.route && (
                  <div className="mt-4 space-y-3 text-sm">
                    {p.flaky.length > 0 && (
                      <div>
                        <h3 className="font-medium">Flaky steps</h3>
                        <ul className="mt-1 list-disc pl-5 text-muted-foreground">
                          {p.flaky.map((f, i) => (
                            <li key={i}>
                              <strong>{f.step}</strong> ({f.attempts} attempts) — {f.reason}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {p.notes.length > 0 && (
                      <div>
                        <h3 className="font-medium">Notes</h3>
                        <ul className="mt-1 list-disc pl-5 text-muted-foreground">
                          {p.notes.map((n, i) => (
                            <li key={i}>{n}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {(p.apiErrors.length > 0 || p.consoleErrors.length > 0) && (
                      <div>
                        <h3 className="font-medium">Errors</h3>
                        <ul className="mt-1 list-disc break-all pl-5 font-mono text-xs text-destructive">
                          {[...p.apiErrors, ...p.consoleErrors].map((e, i) => (
                            <li key={i}>{e.slice(0, 300)}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {p.screenshot && (
                      <img
                        src={`/qa-report/${p.screenshot.replace(/^\.?\//, "")}`}
                        alt={`Screenshot of ${p.label} during the QA run`}
                        loading="lazy"
                        className="w-full rounded-lg border border-border"
                      />
                    )}
                    <p className="text-xs text-muted-foreground">
                      Re-run just this page: <code>QA_ROUTES={p.route} npm run qa:page</code>
                    </p>
                  </div>
                )}
              </article>
            ))}
            {pages.length === 0 && (
              <p className="text-sm text-muted-foreground">No pages match this filter.</p>
            )}
          </div>
        </>
      )}
    </main>
  );
}
