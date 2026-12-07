#!/usr/bin/env node
/**
 * Turns tests/e2e/qa-report/results.json into:
 *   - report.md              human-readable matrix + per-page detail
 *   - qa-report.json         machine-readable export for CI dashboards
 *   - per-page/<slug>.md     one report file per tested page
 *
 * The local development server reads these artifacts directly. Avoid copying
 * authenticated account reports or screenshots into the public assets tree.
 */
import fs from "node:fs";
import path from "node:path";

const OUT_DIR = path.join(process.cwd(), "tests", "e2e", "qa-report");
const RESULTS = path.join(OUT_DIR, "results.json");
const hasQaSession = Boolean(
  (process.env.LOVABLE_BROWSER_SUPABASE_STORAGE_KEY &&
    process.env.LOVABLE_BROWSER_SUPABASE_SESSION_JSON) ||
    (process.env.QA_EMAIL && process.env.QA_PASSWORD),
);

function readResults() {
  if (fs.existsSync(RESULTS)) return JSON.parse(fs.readFileSync(RESULTS, "utf8"));
  if (hasQaSession) {
    console.error("No results.json found. The configured QA matrix did not produce a report.");
    process.exit(1);
  }
  return {
    generatedAt: new Date().toISOString(),
    baseUrl: process.env.E2E_BASE_URL ?? "http://localhost:8080",
    results: [],
    skipReason: "No QA session is configured. Authenticated account checks did not run.",
  };
}

const raw = readResults();
const { generatedAt, baseUrl, results, routeFilter = [], partial = false, maxAttempts = 1 } = raw;
const skipReason = results.length === 0 ? raw.skipReason ?? "No account pages ran." : undefined;
const icon = (v) => (v === "pass" ? "✅" : v === "fail" ? "❌" : v === "skip" ? "➖" : "·");
const COLUMNS = ["load", "save", "persistence", "sync", "api", "console"];
const slug = (route) => route.replace(/^\/+|\/+$/g, "").replace(/\W+/g, "-") || "root";

const failedPages = results.filter((r) => Object.values(r.checks).includes("fail"));
const flakyPages = results.filter((r) => (r.flaky ?? []).length > 0);
const summaryStatus = skipReason ? "skip" : failedPages.length === 0 ? "pass" : "fail";

function pageDetail(r) {
  const lines = [`### ${r.label} (\`${r.route}\`)`, ""];
  if (r.screenshot) lines.push(`Screenshot: \`${r.screenshot}\``, "");
  if (typeof r.durationMs === "number")
    lines.push(`Duration: ${(r.durationMs / 1000).toFixed(1)}s`, "");
  if (r.flaky?.length)
    lines.push(
      "Flaky steps:",
      ...r.flaky.map((f) => `- **${f.step}** (${f.attempts} attempts) — ${f.reason}`),
      "",
    );
  if (r.notes?.length) lines.push("Notes:", ...r.notes.map((n) => `- ${n}`), "");
  if (r.apiErrors?.length) lines.push("API errors:", ...r.apiErrors.map((e) => `- \`${e}\``), "");
  if (r.consoleErrors?.length)
    lines.push("Console errors:", ...r.consoleErrors.map((e) => `- \`${e.slice(0, 300)}\``), "");
  if (!r.flaky?.length && !r.notes?.length && !r.apiErrors?.length && !r.consoleErrors?.length)
    lines.push("No issues detected.", "");
  return lines;
}

const lines = [
  "# VeggieDoor — Account Center QA run",
  "",
  `- Generated: ${generatedAt}`,
  `- Target: ${baseUrl}`,
  `- Status: ${summaryStatus.toUpperCase()}`,
  ...(skipReason ? [`- Reason: ${skipReason}`] : []),
  partial ? `- Scope: partial run (filter: ${routeFilter.join(", ")})` : "- Scope: full matrix",
  `- Pages tested: ${results.length}`,
  `- Pages with failures: ${failedPages.length}`,
  `- Pages with flaky steps: ${flakyPages.length}`,
  `- Retry budget per assertion: ${maxAttempts}`,
  "",
  "## Matrix",
  "",
  `| Page | Route | ${COLUMNS.map((c) => c.replace(/^\w/, (m) => m.toUpperCase())).join(" | ")} | Flaky |`,
  `| --- | --- | ${COLUMNS.map(() => "---").join(" | ")} | --- |`,
];

for (const r of results) {
  const flaky = r.flaky?.length ? r.flaky.map((f) => f.step).join(", ") : "—";
  lines.push(
    `| ${r.label} | \`${r.route}\` | ${COLUMNS.map((c) => icon(r.checks[c])).join(" | ")} | ${flaky} |`,
  );
}

lines.push("", "## Details", "");
for (const r of results) lines.push(...pageDetail(r));

const markdown = lines.join("\n");
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, "report.md"), markdown);
console.log(`Wrote ${path.join(OUT_DIR, "report.md")}`);

// Per-page markdown reports
const perPageDir = path.join(OUT_DIR, "per-page");
fs.mkdirSync(perPageDir, { recursive: true });
for (const r of results) {
  const body = [
    `# ${r.label} — QA report`,
    "",
    `- Route: \`${r.route}\``,
    `- Generated: ${generatedAt}`,
    `- Target: ${baseUrl}`,
    "",
    `| ${COLUMNS.join(" | ")} |`,
    `| ${COLUMNS.map(() => "---").join(" | ")} |`,
    `| ${COLUMNS.map((c) => icon(r.checks[c])).join(" | ")} |`,
    "",
    ...pageDetail(r).slice(1),
  ].join("\n");
  fs.writeFileSync(path.join(perPageDir, `${slug(r.route)}.md`), body);
}
console.log(`Wrote ${results.length} per-page report(s) to ${perPageDir}`);

// Machine-readable export for CI dashboards
const machine = {
  schema: "veggiedoor.qa-matrix/1",
  generatedAt,
  baseUrl,
  partial,
  routeFilter,
  maxAttempts,
  summary: {
    pagesTested: results.length,
    pagesFailed: failedPages.length,
    pagesFlaky: flakyPages.length,
    checks: COLUMNS.reduce((acc, c) => {
      acc[c] = {
        pass: results.filter((r) => r.checks[c] === "pass").length,
        fail: results.filter((r) => r.checks[c] === "fail").length,
        skip: results.filter((r) => r.checks[c] === "skip").length,
      };
      return acc;
    }, {}),
    totalDurationMs: results.reduce((sum, r) => sum + (r.durationMs ?? 0), 0),
    status: summaryStatus,
    ...(skipReason ? { skipReason } : {}),
  },
  pages: results.map((r) => ({
    route: r.route,
    slug: slug(r.route),
    label: r.label,
    status: Object.values(r.checks).includes("fail") ? "fail" : "pass",
    checks: r.checks,
    durationMs: r.durationMs ?? null,
    flaky: r.flaky ?? [],
    notes: r.notes ?? [],
    apiErrors: r.apiErrors ?? [],
    consoleErrors: r.consoleErrors ?? [],
    screenshot: r.screenshot?.replaceAll("\\", "/") ?? null,
  })),
};
fs.writeFileSync(path.join(OUT_DIR, "qa-report.json"), JSON.stringify(machine, null, 2));
console.log(`Wrote ${path.join(OUT_DIR, "qa-report.json")}`);
