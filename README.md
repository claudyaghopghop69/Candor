# Candor — free AI mock interviews

Personalised, adaptive interview practice built from your resume, the real job description and the company. Free for everyone — no tiers, no credits, no paywall.

Stack: Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Supabase (Postgres + Auth) · pluggable AI providers (Groq, Gemini, OpenRouter, Cerebras, self-hosted Ollama).

## Run it locally (about 15 minutes, all free)

You need [Node.js 20+](https://nodejs.org) and a free [Supabase](https://supabase.com) account.

1. **Install**
   ```bash
   npm install
   cp .env.example .env.local
   ```
2. **Create the database** — in Supabase: *New project* → *SQL Editor* → paste all of `supabase/migrations/0001_init.sql` → *Run*.
   Then *Project Settings → API*: copy the URL and `anon` key into `.env.local`. (Optional: the `service_role` key, only needed for "delete my account".)
3. **Auth settings** — *Authentication → URL Configuration*: set Site URL to `http://localhost:3000` and add `http://localhost:3000/auth/callback` to Redirect URLs.
4. **Get a free AI key** — sign up at [console.groq.com](https://console.groq.com), create an API key, put it in `GROQ_API_KEY`. Check the console's model list; if the default model IDs in `.env.example` are gone, set `GROQ_MODEL_FAST` / `GROQ_MODEL_SMART`.
   *No key at all?* Install [Ollama](https://ollama.com), run `ollama pull llama3.1:8b && ollama pull qwen2.5:14b`, and set `AI_PROVIDERS=ollama`.
5. **Start**
   ```bash
   npm run dev        # http://localhost:3000
   npm test           # engine, scoring, AI plumbing, upload validation, full interview flow
   npm run typecheck
   ```

## Project layout
```
docs/                      PRD, MVP & roadmap, architecture, database, prompts, UX, PROGRESS
supabase/migrations/       schema + RLS          supabase/tests/  RLS test suite
src/lib/schemas.ts         every data shape (zod) — AI output is validated against these
src/lib/ai/                provider interface, adapters, fallback chain, JSON repair, task API
src/lib/prompts/           one template per task + injection guardrails
src/lib/interview/         engine (pure), rubrics, scoring, service (orchestration)
src/lib/documents/         upload validation + PDF/DOCX/TXT text extraction
src/app/                   pages + API routes        src/components/  UI
tests/                     node:test suites
```

## Switching AI providers
Set `AI_PROVIDERS` to a comma-separated chain, e.g. `groq,gemini,ollama`. On a rate limit or outage the next one is tried. Adding a provider with an OpenAI-compatible API is one entry in `src/lib/ai/registry.ts`.

## Free-tier honesty
Free API tiers change without notice (Gemini's was cut sharply in Dec 2025 and again in 2026). Nothing here assumes they stay free. The fallback chain, ~12 AI calls per interview, per-user daily caps, and the Ollama path exist so the platform can stay free even if every hosted free tier disappears.
