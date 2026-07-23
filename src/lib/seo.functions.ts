// Server-side JSON-LD validation. Called from the SEO admin before save
// so invalid structured data never reaches the public site.
import { createServerFn } from "@tanstack/react-start";
import { validateJsonLdString, type SeoValidationResult } from "@/lib/seo-validate";

export const validateJsonLd = createServerFn({ method: "POST" })
  .inputValidator((input: { schema: string }) => {
    if (typeof input?.schema !== "string") throw new Error("schema must be a string");
    return input;
  })
  .handler(async ({ data }): Promise<SeoValidationResult> => {
    return validateJsonLdString(data.schema);
  });