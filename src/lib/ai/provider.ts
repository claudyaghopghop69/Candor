/**
 * Low-level provider contract. Anything that can turn (system, user) into text fits here.
 * Higher-level tasks (analyzeResume, evaluateAnswer, …) live in ./tasks.ts and work with ANY provider.
 */
export interface CompletionRequest {
  system: string;
  user: string;
  json: boolean;          // ask for a JSON object response where the provider supports it
  maxTokens: number;
  temperature: number;
  tier: "fast" | "smart"; // fast = extraction/cheap; smart = interviewing/evaluation
}

export interface LLMProvider {
  readonly name: string;
  complete(req: CompletionRequest, signal?: AbortSignal): Promise<string>;
}

export class ProviderError extends Error {
  retryAfterSec?: number;
  constructor(public provider: string, public status: number | null, message: string, public retryable: boolean) {
    super(`[${provider}] ${message}`);
  }
}

/** Try providers in order; move to the next on rate limits, outages and timeouts. */
export class FallbackProvider implements LLMProvider {
  readonly name: string;
  constructor(private providers: LLMProvider[], private timeoutMs = 45000) {
    if (providers.length === 0) throw new Error("No AI providers configured. Set AI_PROVIDERS in your environment.");
    this.name = providers.map((p) => p.name).join("→");
  }
  async complete(req: CompletionRequest): Promise<string> {
    let last: unknown;
    for (const p of this.providers) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), this.timeoutMs);
      try {
        return await p.complete(req, ctrl.signal);
      } catch (e) {
        last = e;
        const retryable = e instanceof ProviderError ? e.retryable : true; // network / abort errors → try next
        if (!retryable) throw e;
      } finally {
        clearTimeout(timer);
      }
    }
    throw last instanceof Error ? last : new Error("All AI providers failed");
  }
}
