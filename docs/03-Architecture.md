# System Architecture

## Shape: modular monolith
One Next.js (App Router, TypeScript) app. Server code lives in `src/lib/*` modules with no UI imports, so the engine can be tested — or moved to a worker — without touching pages.

```
Browser (React, Tailwind)
   │  fetch JSON (no secrets, no AI keys)
   ▼
Next.js route handlers  /api/*          ← auth check, zod validation, rate limit
   │
   ├── lib/documents   PDF/DOCX/TXT → plain text (in memory, file discarded)
   ├── lib/interview   pure engine: plan → turn → state → finish
   ├── lib/prompts     one template per task, untrusted-input fencing
   ├── lib/ai          AIProvider interface + adapters + fallback chain + JSON repair
   └── lib/db          Supabase client (Postgres + RLS)
```

## AI provider layer (no lock-in)
```ts
interface AIProvider {
  name: string;
  complete(req: { system: string; user: string; json: boolean; maxTokens: number; temperature: number }): Promise<string>;
}
```
Task functions (`analyzeResume`, `analyzeJobDescription`, `matchProfile`, `planInterview`, `runTurn`, `generateReport`) sit on top of `complete()` and validate output with zod. Adapters:

| Adapter | Covers | Notes |
|---|---|---|
| `openai-compatible` | Groq, OpenRouter, Cerebras, Together, **self-hosted Ollama / vLLM / llama.cpp** | One adapter, many hosts — just base URL + key + model |
| `gemini` | Google AI Studio | Separate request format |

`AI_PROVIDERS=groq,gemini,ollama` defines a **fallback chain**: on 429/5xx/timeout the next provider is tried. Model tiers: a small fast model for extraction (`AI_MODEL_FAST`) and a stronger one for interviewing/evaluation (`AI_MODEL_SMART`).

### Free-tier reality check (verified Nov 2026 — re-check before launch)
- **Groq**: free tier, no card, OpenAI-compatible; limits are per organisation and per model; the console limits page is authoritative. Groq states it doesn't train on API data. → **default**.
- **Google Gemini**: free tier exists but was cut sharply in Dec 2025 and again in 2026; limits are per project and shown in AI Studio. Free-tier data may be used by Google to improve products — **check terms before sending resumes**; off by default.
- **OpenRouter `:free` models**: 20 req/min and 50 req/day (1,000/day after a one-time $10 credit purchase) — useful only as a last-resort fallback.
- **Self-hosted (Ollama/vLLM)**: zero per-request cost, needs a machine; the long-term free-forever path if traffic outgrows free tiers.

No external API is assumed to stay free. The cost plan is: (1) minimise calls, (2) chain free providers, (3) self-host an open-weight model when needed.

### Call budget per interview (the main cost lever)
| Step | Calls |
|---|---|
| Resume analysis (cached per resume) | 1 |
| JD analysis + match (cached per application) | 2 |
| Plan | 1 |
| Each answer: evaluate **and** produce next question in one call | 1 × N |
| Report | 1 |
| **10-question interview, reusing analysed resume/JD** | **≈ 12** |

Context is a compact structured summary (profile + role + plan + last 2 turns + running competency scores), not the full resume or transcript.

## Interview state machine
`planned → in_progress → (completed | abandoned)`; each turn: `evaluate(answer) → decide(follow_up | next | end) → adjust difficulty → persist`. The engine (`lib/interview/engine.ts`) is pure: given state + AI turn output, it returns new state. All randomness and I/O are outside it, so it is unit-tested deterministically.

Guards enforced in code, not trusted to the model:
- max follow-ups per question (default 2)
- question cap / time cap ends the interview
- difficulty moves at most one step per turn, within Easy–Advanced
- scores clamped to rubric maxima

## Security
- Supabase Row Level Security: every row carries `user_id`; policies `user_id = auth.uid()`.
- AI keys only in server env; all AI calls from route handlers.
- zod validation on every request body and every AI response; malformed AI JSON → one repair retry → graceful error.
- Prompt-injection: resume/JD/company text wrapped in `<untrusted_document>` fences, system prompt instructs to treat as data; outputs are schema-validated so injected instructions can't change control flow.
- Upload: extension + magic-byte check, 5 MB cap, parsed in memory, never written to storage.
- Rate limits: per-user daily interview cap and per-minute turn cap (DB-backed, works on serverless).

## Hosting (free-tier candidates — decision needed, see README)
- App: Vercel Hobby, Netlify free, or Cloudflare Pages/Workers.
- DB + Auth: Supabase free project (note: free projects pause after inactivity — verify current terms).
