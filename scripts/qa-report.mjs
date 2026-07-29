#!/usr/bin/env node
/**
 * Turns tests/e2e/qa-report/results.json into a readable QA run report
 * (markdown table per page + failure detail) written next to the raw JSON
 * and copied to /mnt/documents when that directory exists.
 */
import fs from "node:fs";
import path from "node:path";

const OUT_DIR = path.join(process.cwd(), "tests", "e2e", "qa-report");
const RESULTS = path.join(OUT_DIR, "results.json");

if (!fs.existsSync(RESULTS)) {
  console.error("No results.json found. Run `npm run qa:matrix` first.");
  process.exit(1);
}

const { generatedAt, baseUrl, results } = JSON.parse(fs.readFileSync(RESULTS, "utf8"));
const icon = (v) => (v === "pass" ? "✅" : v === "fail" ? "❌" : v === "skip" ? "➖" : "·");
const COLUMNS = ["load", "save", "persistence", "sync", "api", "console"];

const lines = [
  "# VeggieDoor — Account Center QA run",
  "",
  `- Generated: ${generatedAt}`,
  `- Target: ${baseUrl}`,
  `- Pages tested: ${results.length}`,
  `- Pages with failures: ${results.filter((r) => Object.values(r.checks).includes("fail")).length}`,
  "",
  "## Matrix",
  "",
  `| Page | Route | ${COLUMNS.map((c) => c.replace(/^\w/, (m) => m.toUpperCase())).join(" | ")} |`,
  `| --- | --- | ${COLUMNS.map(() => "---").join(" | ")} |`,
];

for (const r of results) {
  lines.push(`| ${r.label} | \`${r.route}\` | ${COLUMNS.map((c) => icon(r.checks[c])).join(" | ")} |`);
}

lines.push("", "## Details", "");
for (const r of results) {
  lines.push(`### ${r.label} (\`${r.route}\`)`, "");
  if (r.screenshot) lines.push(`Screenshot: \`${r.screenshot}\``, "");
  if (r.notes?.length) lines.push("Notes:", ...r.notes.map((n) => `- ${n}`), "");
  if (r.apiErrors?.length) lines.push("API errors:", ...r.apiErrors.map((e) => `- \`${e}\``), "");
  if (r.consoleErrors?.length)
    lines.push("Console errors:", ...r.consoleErrors.map((e) => `- \`${e.slice(0, 300)}\``), "");
  if (!r.notes?.length && !r.apiErrors?.length && !r.consoleErrors?.length)
    lines.push("No issues detected.", "");
}

const markdown = lines.join("\n");
const target = path.join(OUT_DIR, "report.md");
fs.writeFileSync(target, markdown);
console.log(`Wrote ${target}`);

const docs = "/mnt/documents";
if (fs.existsSync(docs)) {
  fs.writeFileSync(path.join(docs, "veggiedoor-qa-report.md"), markdown);
  console.log("Copied to /mnt/documents/veggiedoor-qa-report.md");
}