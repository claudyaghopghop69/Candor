# Progress Tracker

_Last updated: 20 Nov 2026 — end of session 1 (Phases 0–4 code complete; not yet run against live services)_

## Completed
- **Phase 0 — Planning:** PRD, MVP prioritisation, architecture, schema, prompt architecture, UX page map, roadmap (`docs/`).
- **Database:** 8 tables + progress view, RLS on all, composite ownership FKs, cascades, length limits.
- **AI layer:** `LLMProvider` interface; OpenAI-compatible adapter (Groq / OpenRouter / Cerebras / Ollama / vLLM) and Gemini adapter; env-driven fallback chain; JSON extraction + one-shot repair; task API (`analyzeResume`, `analyzeJobDescription`, `summarizeCompany`, `matchCandidate`, `planInterview`, `runTurn`, `generateReport`).
- **Interview engine:** plan → one question at a time → evaluate → follow-up/next → adaptive difficulty → end by plan/time/turn cap/user. Model suggests, code decides.
- **Evaluation:** 4 code-defined rubrics (Behavioural STAR 2/2/3/2/1, Technical, Case, Communication); clamping; competency averages; overall /100; readiness.
- **App:** landing, sign up/in, dashboard, Journey A + B creation (resume upload/paste/reuse, JD paste/upload), application page (match, role profile, labelled company context, config, status, history, progress), interview room, report, privacy + deletion.
- **Security:** server-only AI calls, zod on all inputs, upload magic-byte checks, injection fencing, rate limits, security headers, no open redirects, no original files stored.

## Tests run in this session
| Suite | Result |
|---|---|
| Schema migration on PostgreSQL 16 | ✅ applies cleanly |
| RLS / isolation (8 checks) | ✅ all pass |
| Unit + flow tests (18) — scoring, engine limits, difficulty, JSON repair, provider fallback, registry, injection fence, provenance downgrade, upload validation, full interview flow, cross-user access, daily cap, early end | ✅ 18/18 |
| Strict TypeScript on core library + tests | ✅ 0 errors |
| Syntax check of all 52 TS/TSX files | ✅ |

## Not yet verified (honest gaps)
- `npm install`, `next build`, and type-checking of the **UI/route code** — the build workspace had no npm access. Expect a few small type fixes on first build.
- Real AI output quality — no live model was called; flow tests use a scripted test double.
- PDF/DOCX extraction on real files (`unpdf`, `mammoth`).
- Supabase Auth end-to-end (sign-up email, callback).

## Known limitations
- Next question is written at the pre-adaptation difficulty; the change applies from the question after.
- Company context is general knowledge + user notes only (no live web research yet).
- No standalone profile/settings page; no voice.

## Next (Session 2)
1. On your machine: `npm install && npm run build`, fix any type errors, run a real interview with a Groq key.
2. Tune prompts on 5 realistic profiles (fresher BA, MBA ops @ Swiggy, SDE-2, career switcher to PM, senior finance).
3. Phase 5: candidate profile page, retake-same-questions, side-by-side session comparison.
4. Playwright e2e test of the full journey.
5. Phase 6 design: grounded company research with citations within free limits.
