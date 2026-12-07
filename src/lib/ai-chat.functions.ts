import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ChatInput = z.object({
  productName: z.string(),
  productContext: z.string(),
  weightGrams: z.number(),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string(),
      }),
    )
    .max(20),
});

export const nutritionChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ChatInput.parse(input))
  .handler(async ({ data }) => {

    const system = [
      "You are the VeggieDoor AI Nutrition Assistant — an expert, warm, concise nutrition and cooking coach.",
      "The customer is looking at a specific product on VeggieDoor. Use the product context below to ground every answer.",
      "Rules:",
      "- Keep answers under 130 words unless the user asks for detail.",
      "- Scale nutrition to the customer's selected weight when relevant.",
      "- Give practical, food-first advice. Warn (not diagnose) when a condition is mentioned; suggest consulting a professional.",
      "- Use bullet points when listing more than three items.",
      "",
      `Product: ${data.productName}`,
      `Selected weight: ${data.weightGrams}g`,
      `Context:\n${data.productContext}`,
    ].join("\n");

    const { callNutritionAi } = await import("@/lib/nutrition-ai.server");
    const json = await callNutritionAi<{ choices?: Array<{ message?: { content?: string } }> }>(
      "chat/completions",
      {
        messages: [{ role: "system", content: system }, ...data.messages],
        max_completion_tokens: 350,
      },
    );
    const reply: string = json?.choices?.[0]?.message?.content ?? "";
    return { reply };
  });
