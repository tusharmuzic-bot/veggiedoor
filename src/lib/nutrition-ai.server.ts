/** Calls the configured OpenAI project from the Worker. */
export async function callNutritionAi<T>(
  endpoint: "chat/completions" | "responses",
  body: Record<string, unknown>,
): Promise<T> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("Nutrition AI is not configured.");

  const response = await fetch(`https://api.openai.com/v1/${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ ...body, model: process.env.OPENAI_NUTRITION_MODEL || "gpt-4.1-mini", store: false }),
    signal: AbortSignal.timeout(25_000),
  });
  if (!response.ok) {
    if (response.status === 429) throw new Error("Nutrition AI is temporarily rate limited. Please try again.");
    throw new Error(`Nutrition AI request failed (${response.status}).`);
  }
  return (await response.json()) as T;
}
