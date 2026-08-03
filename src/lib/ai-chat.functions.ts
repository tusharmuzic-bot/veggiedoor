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
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("Missing LOVABLE_API_KEY");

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

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "system", content: system }, ...data.messages],
      }),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      if (response.status === 429)
        throw new Error("Rate limit reached — please try again in a moment.");
      if (response.status === 402)
        throw new Error("AI credits exhausted. Please add credits in your workspace.");
      throw new Error(`AI request failed: ${response.status} ${text.slice(0, 200)}`);
    }
    const json = await response.json();
    const reply: string = json?.choices?.[0]?.message?.content ?? "";
    return { reply };
  });
