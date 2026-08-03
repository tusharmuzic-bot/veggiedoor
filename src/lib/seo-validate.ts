// Pure JSON-LD validation shared by admin UI and server function.
// Returns structured errors (blocking) and warnings (advisory).

export type SeoValidationIssue = { severity: "error" | "warning"; message: string; path?: string };
export type SeoValidationResult = { ok: boolean; parsed: unknown; issues: SeoValidationIssue[] };

const REQUIRED_BY_TYPE: Record<string, string[]> = {
  Article: ["headline"],
  NewsArticle: ["headline"],
  BlogPosting: ["headline"],
  Product: ["name"],
  Organization: ["name"],
  WebSite: ["name", "url"],
  WebPage: [],
  FAQPage: ["mainEntity"],
  BreadcrumbList: ["itemListElement"],
  Recipe: ["name"],
  Person: ["name"],
  Event: ["name", "startDate"],
};

function validateNode(node: unknown, path: string, issues: SeoValidationIssue[]) {
  if (!node || typeof node !== "object") {
    issues.push({ severity: "error", message: "Root must be an object or array of objects", path });
    return;
  }
  if (Array.isArray(node)) {
    node.forEach((n, i) => validateNode(n, `${path}[${i}]`, issues));
    return;
  }
  const obj = node as Record<string, unknown>;
  if (!obj["@context"]) {
    issues.push({
      severity: "warning",
      message: 'Missing "@context" — Google recommends "https://schema.org"',
      path,
    });
  } else if (
    typeof obj["@context"] === "string" &&
    !/schema\.org/.test(obj["@context"] as string)
  ) {
    issues.push({ severity: "warning", message: '"@context" should reference schema.org', path });
  }
  const type = obj["@type"];
  if (!type) {
    issues.push({ severity: "error", message: 'Missing "@type"', path });
    return;
  }
  const typeName = Array.isArray(type) ? String(type[0]) : String(type);
  const required = REQUIRED_BY_TYPE[typeName];
  if (required) {
    for (const key of required) {
      if (obj[key] === undefined || obj[key] === null || obj[key] === "") {
        issues.push({ severity: "error", message: `"${typeName}" requires "${key}"`, path });
      }
    }
  }
}

export function validateJsonLdString(input: string): SeoValidationResult {
  const trimmed = input.trim();
  if (!trimmed) return { ok: true, parsed: null, issues: [] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (e) {
    return {
      ok: false,
      parsed: null,
      issues: [{ severity: "error", message: e instanceof Error ? e.message : "Invalid JSON" }],
    };
  }
  const issues: SeoValidationIssue[] = [];
  validateNode(parsed, "$", issues);
  const ok = !issues.some((i) => i.severity === "error");
  return { ok, parsed, issues };
}

/** Lightweight defensive shape check used by SiteSeoHandler before
 * emitting <script type="application/ld+json"> on the public site. */
export function isRenderableJsonLd(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value === "string") {
    try {
      return isRenderableJsonLd(JSON.parse(value));
    } catch {
      return false;
    }
  }
  if (Array.isArray(value)) return value.every((v) => isRenderableJsonLd(v));
  if (typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  return typeof obj["@type"] === "string" || Array.isArray(obj["@type"]);
}
