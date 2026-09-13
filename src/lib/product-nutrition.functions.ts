// Admin-only AI generation of nutrition facts / benefits / cooking tips for a product.
//
// The gateway's OpenAI models are served on the Responses API and must stream
// (see knowledge: ai-responses-api) — we consume the stream server-side and
// return the parsed object, so callers keep plain request/response semantics.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type GeneratedNutrient = { label: string; value: number; unit: string };

export type GeneratedNutritionFacts = {
  nutrition: GeneratedNutrient[];
  benefits: string[];
  cookingTips: string[];
  storage: string;
  shelfLife: string;
};

const NUTRITION_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    nutrition: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          label: { type: "string" },
          value: { type: "number" },
          unit: { type: "string" },
        },
        required: ["label", "value", "unit"],
      },
    },
    benefits: { type: "array", items: { type: "string" } },
    cookingTips: { type: "array", items: { type: "string" } },
    storage: { type: "string" },
    shelfLife: { type: "string" },
  },
  required: ["nutrition", "benefits", "cookingTips", "storage", "shelfLife"],
} as const;

const factsSchema = z.object({
  nutrition: z
    .array(z.object({ label: z.string().min(1), value: z.number(), unit: z.string().min(1) }))
    .min(4),
  benefits: z.array(z.string().min(1)),
  cookingTips: z.array(z.string().min(1)),
  storage: z.string(),
  shelfLife: z.string(),
});

const PROMPT_RULES = [
  "You are a food-science data generator for an Indian fresh-produce grocery store.",
  "Return realistic nutrition facts PER 100 g of the raw, edible portion of the product.",
  "Always include these labels when they apply, in this order: Calories (kcal), Protein (g), Carbs (g), Fiber (g), Fats (g), Sugar (g), then 3-6 relevant micronutrients from: Vitamin A (µg), Vitamin C (mg), Vitamin K (µg), Iron (mg), Calcium (mg), Potassium (mg), Folate (µg), Magnesium (mg).",
  "Use the exact unit strings shown in parentheses above (kcal, g, mg, µg).",
  "Give 4-6 short health benefits (max 12 words each) and 3-5 practical Indian-kitchen cooking tips.",
  "storage: one short sentence. shelfLife: a short range such as '4-6 days refrigerated'.",
  "Never invent medical claims. Use standard reference values for the produce.",
].join("\n");

/** Calls the Lovable AI Gateway and returns validated nutrition facts. */
async function generateFacts(input: {
  name: string;
  category?: string | null;
  description?: string | null;
  origin?: string | null;
}): Promise<GeneratedNutritionFacts> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("Missing LOVABLE_API_KEY");

  const userPrompt = [
    `Product: ${input.name}`,
    input.category ? `Category: ${input.category}` : "",
    input.description ? `Description: ${input.description}` : "",
    input.origin ? `Origin: ${input.origin}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const res = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
      "X-Lovable-AIG-SDK": "fetch",
    },
    body: JSON.stringify({
      model: "openai/gpt-6-astra",
      stream: true,
      reasoning: { effort: "low", summary: "auto" },
      instructions: PROMPT_RULES,
      input: userPrompt,
      text: {
        format: {
          type: "json_schema",
          name: "nutrition_facts",
          strict: true,
          schema: NUTRITION_JSON_SCHEMA,
        },
      },
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (res.status === 429) throw new Error("AI rate limit reached — try again in a moment.");
    if (res.status === 402)
      throw new Error("AI credits exhausted. Add credits to the workspace to continue.");
    throw new Error(`AI request failed: ${res.status} ${text.slice(0, 200)}`);
  }

  // Accumulate the SSE output_text deltas — only the final JSON matters here.
  const reader = res.body?.getReader();
  if (!reader) throw new Error("AI returned an empty response");
  const decoder = new TextDecoder();
  let buffer = "";
  let out = "";
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    buffer += decoder.decode(chunk.value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      try {
        const event = JSON.parse(payload) as {
          type?: string;
          delta?: string;
          response?: { output_text?: string };
        };
        if (event.type === "response.output_text.delta" && typeof event.delta === "string") {
          out += event.delta;
        } else if (event.type === "response.completed" && event.response?.output_text) {
          if (!out) out = event.response.output_text;
        }
      } catch {
        /* ignore partial/non-JSON keepalives */
      }
    }
  }

  if (!out.trim()) throw new Error("AI did not return nutrition data — please retry.");
  return factsSchema.parse(JSON.parse(out));
}

const generateInput = z.object({
  name: z.string().min(1),
  category: z.string().nullish(),
  description: z.string().nullish(),
  origin: z.string().nullish(),
});

/**
 * Generate facts for the admin product editor without saving — the admin can
 * review/edit the rows before hitting Save.
 */
export const draftProductNutrition = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => generateInput.parse(data))
  .handler(async ({ data }) => {
    const { assertAdminRequest } = await import("./admin-guard.server");
    await assertAdminRequest();
    return generateFacts(data);
  });

/**
 * Generate and persist facts for an existing product. Used right after an admin
 * creates a product, and by the backfill below.
 */
export const fillProductNutrition = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({ productId: z.string().uuid(), force: z.boolean().optional() }).parse(data),
  )
  .handler(async ({ data }) => {
    const { assertAdminRequest } = await import("./admin-guard.server");
    await assertAdminRequest();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: product, error } = await supabaseAdmin
      .from("products")
      .select("id, name, description, origin, nutrition, benefits, cooking_tips_list, categories(name)")
      .eq("id", data.productId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!product) throw new Error("Product not found");

    const existing = Array.isArray(product.nutrition) ? product.nutrition : [];
    if (existing.length > 0 && !data.force) {
      return { skipped: true as const, productId: product.id };
    }

    const category = (product as { categories?: { name?: string } | null }).categories?.name ?? null;
    const facts = await generateFacts({
      name: product.name,
      category,
      description: product.description,
      origin: product.origin,
    });

    const patch: Record<string, unknown> = { nutrition: facts.nutrition };
    if (data.force || !(product.benefits ?? []).length) patch["benefits"] = facts.benefits;
    if (data.force || !(product.cooking_tips_list ?? []).length)
      patch["cooking_tips_list"] = facts.cookingTips;

    const { error: updateError } = await supabaseAdmin
      .from("products")
      .update(patch as never)
      .eq("id", product.id);
    if (updateError) throw new Error(updateError.message);

    return { skipped: false as const, productId: product.id, facts };
  });

/** Fill every product that is still missing a nutrition chart. */
export const backfillProductNutrition = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({ limit: z.number().min(1).max(50).optional() }).parse(data ?? {}),
  )
  .handler(async ({ data }) => {
    const { assertAdminRequest } = await import("./admin-guard.server");
    await assertAdminRequest();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: rows, error } = await supabaseAdmin
      .from("products")
      .select("id, name, description, origin, nutrition, benefits, cooking_tips_list, categories(name)")
      .order("name")
      .limit(data.limit ?? 25);
    if (error) throw new Error(error.message);

    const pending = (rows ?? []).filter(
      (r) => !Array.isArray(r.nutrition) || r.nutrition.length === 0,
    );

    let filled = 0;
    const failures: string[] = [];
    for (const row of pending) {
      try {
        const category = (row as { categories?: { name?: string } | null }).categories?.name ?? null;
        const facts = await generateFacts({
          name: row.name,
          category,
          description: row.description,
          origin: row.origin,
        });
        const patch: Record<string, unknown> = { nutrition: facts.nutrition };
        if (!(row.benefits ?? []).length) patch["benefits"] = facts.benefits;
        if (!(row.cooking_tips_list ?? []).length) patch["cooking_tips_list"] = facts.cookingTips;
        const { error: updateError } = await supabaseAdmin
          .from("products")
          .update(patch as never)
          .eq("id", row.id);
        if (updateError) throw new Error(updateError.message);
        filled += 1;
      } catch (e) {
        failures.push(`${row.name}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }

    return { checked: rows?.length ?? 0, pending: pending.length, filled, failures };
  });

export type NutritionCoverageRow = {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  nutrientCount: number;
  benefitCount: number;
  tipCount: number;
  hasStorage: boolean;
  hasShelfLife: boolean;
  missing: string[];
};

/** Coverage report for the admin nutrition dashboard. */
export const nutritionCoverage = createServerFn({ method: "GET" }).handler(async () => {
  const { assertAdminRequest } = await import("./admin-guard.server");
  await assertAdminRequest();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data, error } = await supabaseAdmin
    .from("products")
    .select("id, name, slug, is_active, nutrition, benefits, cooking_tips_list, storage_tips, shelf_life")
    .order("name");
  if (error) throw new Error(error.message);

  const rows: NutritionCoverageRow[] = (data ?? []).map((p) => {
    const nutrientCount = Array.isArray(p.nutrition) ? p.nutrition.length : 0;
    const benefitCount = (p.benefits ?? []).length;
    const tipCount = (p.cooking_tips_list ?? []).length;
    const hasStorage = Boolean(p.storage_tips && String(p.storage_tips).trim());
    const hasShelfLife = Boolean(p.shelf_life && String(p.shelf_life).trim());
    const missing: string[] = [];
    if (nutrientCount === 0) missing.push("nutrition chart");
    else if (nutrientCount < 6) missing.push("only " + nutrientCount + " nutrients");
    if (benefitCount === 0) missing.push("benefits");
    if (tipCount === 0) missing.push("cooking tips");
    if (!hasStorage) missing.push("storage");
    if (!hasShelfLife) missing.push("shelf life");
    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      isActive: Boolean(p.is_active),
      nutrientCount,
      benefitCount,
      tipCount,
      hasStorage,
      hasShelfLife,
      missing,
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    total: rows.length,
    complete: rows.filter((r) => r.missing.length === 0).length,
    noChart: rows.filter((r) => r.nutrientCount === 0).length,
    incomplete: rows.filter((r) => r.missing.length > 0),
    rows,
  };
});
