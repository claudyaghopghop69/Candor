/**
 * Builds the provider chain from environment variables. Switching providers is a config change,
 * not a code change:  AI_PROVIDERS=groq,gemini,ollama
 */
import { GeminiProvider, OpenAICompatibleProvider } from "./adapters";
import { FallbackProvider, LLMProvider } from "./provider";

type Env = Record<string, string | undefined>;

const PRESETS: Record<string, { baseUrl: string; keyVar?: string; fast: string; smart: string; json?: boolean }> = {
  // Model IDs change often — override with <NAME>_MODEL_FAST / <NAME>_MODEL_SMART.
  groq: { baseUrl: "https://api.groq.com/openai/v1", keyVar: "GROQ_API_KEY", fast: "llama-3.1-8b-instant", smart: "llama-3.3-70b-versatile" },
  openrouter: { baseUrl: "https://openrouter.ai/api/v1", keyVar: "OPENROUTER_API_KEY", fast: "meta-llama/llama-3.3-70b-instruct:free", smart: "meta-llama/llama-3.3-70b-instruct:free", json: false },
  cerebras: { baseUrl: "https://api.cerebras.ai/v1", keyVar: "CEREBRAS_API_KEY", fast: "llama3.1-8b", smart: "llama-3.3-70b" },
  ollama: { baseUrl: "http://localhost:11434/v1", fast: "llama3.1:8b", smart: "qwen2.5:14b" },
};

export function providersFromEnv(env: Env = process.env): LLMProvider {
  const names = (env.AI_PROVIDERS ?? "groq").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const list: LLMProvider[] = [];
  for (const n of names) {
    const up = n.toUpperCase();
    if (n === "gemini") {
      if (!env.GEMINI_API_KEY) continue;
      list.push(new GeminiProvider({ apiKey: env.GEMINI_API_KEY, models: { fast: env.GEMINI_MODEL_FAST ?? "gemini-2.5-flash-lite", smart: env.GEMINI_MODEL_SMART ?? "gemini-2.5-flash" } }));
      continue;
    }
    const p = PRESETS[n];
    if (!p) throw new Error(`Unknown AI provider "${n}". Known: gemini, ${Object.keys(PRESETS).join(", ")}`);
    const apiKey = p.keyVar ? env[p.keyVar] : undefined;
    if (p.keyVar && !apiKey) continue; // not configured → skip silently, others may be
    list.push(new OpenAICompatibleProvider(n, {
      baseUrl: env[`${up}_BASE_URL`] ?? p.baseUrl,
      apiKey,
      models: { fast: env[`${up}_MODEL_FAST`] ?? p.fast, smart: env[`${up}_MODEL_SMART`] ?? p.smart },
      supportsJsonMode: p.json,
    }));
  }
  return new FallbackProvider(list, Number(env.AI_TIMEOUT_MS ?? 45000));
}
