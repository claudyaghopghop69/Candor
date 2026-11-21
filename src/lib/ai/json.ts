import type { ZodType, ZodTypeDef } from "zod";
import type { CompletionRequest, LLMProvider } from "./provider";

/** Pull the first balanced JSON object out of a model reply (handles ```json fences and chatter). */
export function extractJson(text: string): unknown {
  const cleaned = text.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  if (start === -1) throw new Error("No JSON object in model output");
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inStr) { if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) return JSON.parse(cleaned.slice(start, i + 1));
  }
  throw new Error("Unterminated JSON object in model output");
}

export class AIOutputError extends Error {}

/**
 * Ask for JSON, validate with zod, and give the model exactly one chance to repair
 * malformed output. Never returns unvalidated data.
 */
export async function completeJson<T>(provider: LLMProvider, req: Omit<CompletionRequest, "json">, schema: ZodType<T, ZodTypeDef, unknown>): Promise<T> {
  const first = await provider.complete({ ...req, json: true });
  const attempt = (raw: string) => {
    try {
      const parsed = schema.safeParse(extractJson(raw));
      return parsed.success ? { ok: true as const, data: parsed.data } : { ok: false as const, error: parsed.error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
    } catch (e) {
      return { ok: false as const, error: (e as Error).message };
    }
  };
  const a = attempt(first);
  if (a.ok) return a.data;

  const repaired = await provider.complete({
    ...req,
    json: true,
    temperature: 0,
    user: `${req.user}\n\nYour previous reply was invalid: ${a.error}\nReply again with ONLY a corrected JSON object that matches the required shape.`,
  });
  const b = attempt(repaired);
  if (b.ok) return b.data;
  throw new AIOutputError(`AI returned invalid output twice: ${b.error}`);
}
