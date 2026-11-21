import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";

export interface AIConfig {
  provider: "google" | "openai";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  model: any;
  modelName: string;
}

/**
 * Resolves the active AI provider based on environment variables.
 * Prioritizes Google Gemini (`GEMINI_API_KEY` or `GOOGLE_GENERATIVE_AI_API_KEY`),
 * then falls back to OpenAI (`OPENAI_API_KEY`).
 */
export function getAIConfig(): AIConfig | null {
  const geminiKey =
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY;

  if (geminiKey) {
    const google = createGoogleGenerativeAI({
      apiKey: geminiKey,
    });
    return {
      provider: "google",
      model: google("gemini-2.5-flash"),
      modelName: "gemini-2.5-flash",
    };
  }

  const openaiKey = process.env.OPENAI_API_KEY;
  if (openaiKey) {
    const openai = createOpenAI({
      apiKey: openaiKey,
    });
    return {
      provider: "openai",
      model: openai("gpt-4o-mini"),
      modelName: "gpt-4o-mini",
    };
  }

  return null;
}

/**
 * Checks whether any supported AI API key is present in environment variables.
 */
export function isAIConfigured(): boolean {
  return Boolean(
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    process.env.OPENAI_API_KEY
  );
}
