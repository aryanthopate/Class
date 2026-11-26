import { getApiEnv } from "../env.js";

export interface AiCompletionResult {
  content: string;
  model: string;
}

/**
 * Calls OpenRouter using only configured :free models, with automatic fallback on rate limits or errors.
 */
export async function generateWithOpenRouterFree(params: {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
}): Promise<AiCompletionResult> {
  const env = getApiEnv();
  if (!env.OPENROUTER_API_KEY) {
    throw new Error("OPENROUTER_API_KEY is not configured on the API server.");
  }

  const models = env.OPENROUTER_MODELS.split(",")
    .map((m) => m.trim())
    .filter((m) => m.endsWith(":free"));

  if (models.length === 0) {
    throw new Error("No :free OpenRouter models configured in OPENROUTER_MODELS.");
  }

  let lastError: Error | null = null;

  for (const model of models) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30_000);

      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
          "HTTP-Referer": "https://classefy.app",
          "X-Title": "Classefy",
        },
        body: JSON.stringify({
          model,
          temperature: params.temperature ?? 0.3,
          max_tokens: 2048,
          messages: [
            { role: "system", content: params.systemPrompt },
            { role: "user", content: params.userPrompt },
          ],
        }),
      });

      clearTimeout(timeout);

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(`OpenRouter ${model} returned ${res.status}: ${errText.slice(0, 200)}`);
      }

      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content?.trim();
      if (!content) {
        throw new Error(`Empty response from ${model}`);
      }

      return { content, model };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      // Try next free model
    }
  }

  throw lastError ?? new Error("All free AI models are currently busy. Please try again shortly.");
}
