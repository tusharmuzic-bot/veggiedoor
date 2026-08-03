// Server-side JSON-LD validation. Called from the SEO admin before save
// so invalid structured data never reaches the public site.
import { createServerFn } from "@tanstack/react-start";
import { validateJsonLdString, type SeoValidationIssue } from "@/lib/seo-validate";

export type ValidateJsonLdResponse = {
  ok: boolean;
  issues: SeoValidationIssue[];
  /** Re-serialized canonical form (pretty-printed) or null when empty/invalid. */
  canonical: string | null;
};

export const validateJsonLd = createServerFn({ method: "POST" })
  .inputValidator((input: { schema: string }) => {
    if (typeof input?.schema !== "string") throw new Error("schema must be a string");
    return input;
  })
  .handler(async ({ data }): Promise<ValidateJsonLdResponse> => {
    const r = validateJsonLdString(data.schema);
    return {
      ok: r.ok,
      issues: r.issues,
      canonical: r.parsed != null ? JSON.stringify(r.parsed, null, 2) : null,
    };
  });
