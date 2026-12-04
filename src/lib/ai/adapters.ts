import { CompletionRequest, LLMProvider, ProviderError } from "./provider";

const retryableStatus = (s: number) => s === 408 || s === 409 || s === 429 || s >= 500;

/**
 * One adapter for every OpenAI-compatible endpoint:
 * Groq, OpenRouter, Cerebras, Together, and self-hosted Ollama / vLLM / llama.cpp.
 */
export class OpenAICompatibleProvider implements LLMProvider {
  constructor(
    readonly name: string,
    private opts: { baseUrl: string; apiKey?: string; models: { fast: string; smart: string }; supportsJsonMode?: boolean },
  ) {}

  async complete(req: CompletionRequest, signal?: AbortSignal): Promise<string> {
    // Try the requested model; if the big model is too large for the free quota or unavailable,
    // fall back to the small one rather than failing the user's step.
    const tiers: ("fast" | "smart")[] = req.tier === "smart" && this.opts.models.smart !== this.opts.models.fast ? ["smart", "fast"] : [req.tier];
    let last: unknown;
    for (const tier of tiers) {
      try {
        return await this.callWithRetry(this.opts.models[tier], req, signal);
      } catch (e) {
        last = e;
        const status = e instanceof ProviderError ? e.status : null;
        if (!(status === 404 || status === 413 || status === 429 || (status !== null && status >= 500))) throw e;
      }
    }
    throw last;
  }

  /** Rate limits (429) on free tiers are per minute: wait as long as the server asks (max 12s), once. */
  private async callWithRetry(model: string, req: CompletionRequest, signal?: AbortSignal): Promise<string> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.call(model, req, signal);
      } catch (e) {
        if (!(e instanceof ProviderError) || e.status !== 429 || attempt >= 1) throw e;
        const wait = Math.min(12000, Math.max(2000, (e.retryAfterSec ?? 5) * 1000));
        await new Promise((r) => setTimeout(r, wait));
      }
    }
  }

  private async call(model: string, req: CompletionRequest, signal?: AbortSignal): Promise<string> {
    // gpt-oss models reason before answering, and reasoning counts against max_tokens:
    // keep reasoning short and leave modest headroom so the JSON answer isn't cut off.
    const reasoning = /gpt-oss/.test(model);
    const res = await fetch(`${this.opts.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json", ...(this.opts.apiKey ? { Authorization: `Bearer ${this.opts.apiKey}` } : {}) },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: req.system }, { role: "user", content: req.user }],
        temperature: req.temperature,
        max_tokens: reasoning ? req.maxTokens + 800 : req.maxTokens,
        ...(reasoning ? { reasoning_effort: "low" } : {}),
        ...(req.json && this.opts.supportsJsonMode !== false ? { response_format: { type: "json_object" } } : {}),
      }),
    });
    if (!res.ok) {
      const body = (await res.text()).slice(0, 500);
      const err = new ProviderError(this.name, res.status, `HTTP ${res.status} (${model}): ${body}`, retryableStatus(res.status) || res.status === 413 || res.status === 404);
      const ra = Number(res.headers.get("retry-after"));
      if (Number.isFinite(ra) && ra > 0) err.retryAfterSec = ra;
      throw err;
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string }; finish_reason?: string }[] };
    const text = data.choices?.[0]?.message?.content;
    if (!text) throw new ProviderError(this.name, 500, `Empty completion from ${model} (finish_reason=${data.choices?.[0]?.finish_reason ?? "?"})`, true);
    return text;
  }
}

/** Google Gemini (AI Studio) — different wire format. */
export class GeminiProvider implements LLMProvider {
  readonly name = "gemini";
  constructor(private opts: { apiKey: string; models: { fast: string; smart: string } }) {}

  async complete(req: CompletionRequest, signal?: AbortSignal): Promise<string> {
    const model = this.opts.models[req.tier];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetch(url, {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": this.opts.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: req.system }] },
        contents: [{ role: "user", parts: [{ text: req.user }] }],
        generationConfig: { temperature: req.temperature, maxOutputTokens: req.maxTokens, ...(req.json ? { responseMimeType: "application/json" } : {}) },
      }),
    });
    if (!res.ok) {
      const body = (await res.text()).slice(0, 300);
      throw new ProviderError(this.name, res.status, `HTTP ${res.status}: ${body}`, retryableStatus(res.status));
    }
    const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("");
    if (!text) throw new ProviderError(this.name, res.status, "Empty completion", true);
    return text;
  }
}
