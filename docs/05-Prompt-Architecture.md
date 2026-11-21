# AI Prompt Architecture

All templates live in `src/lib/prompts/templates.ts`; shared guardrails in `src/lib/prompts/shared.ts`. Every task returns JSON that is validated by a zod schema in `src/lib/schemas.ts` before anything uses it.

| # | Template | Model tier | Input (compact) | Output schema |
|---|---|---|---|---|
| 1 | `resumeAnalysisPrompt` | fast | resume text (≤24k chars) | `CandidateProfile` incl. vulnerabilities + suggested probes |
| 2 | `jdAnalysisPrompt` | fast | JD text, title | `RoleProfile` |
| 3 | `companyContextPrompt` | fast | company, role, user notes, (Phase 6) cited sources | `CompanyProfile` — every fact has provenance |
| 4 | `matchPrompt` | smart | CandidateProfile + RoleProfile | `MatchReport` |
| 5 | `planPrompt` | smart | profiles, config, past weaknesses | `InterviewPlan` (items with competency, rubric, intent, source, draft question) |
| 6–8 | `turnPrompt` | smart | candidate summary, current item, question, answer, last 2 turns, next item | `TurnResult`: rubric scores + flags + follow-up decision + next question |
| 9–10 | `reportPrompt` | smart | code-computed scores, per-turn flags/missing, JD requirements | `Report`: summary, per-question coaching, roadmap |

**Case evaluation** uses the turn template with the case rubric and a "case mode" block (answers clarifying questions with labelled hypothetical data, keeps the case going across turns).

## Why "evaluate + follow-up + next question" is one call
It cuts calls per interview roughly in half (≈12 instead of ≈22 for 10 questions), which matters most on free tiers. The engine still makes the decision: the model only *suggests* follow-up vs. next.

## What the model decides vs. what code decides
| Model | Code |
|---|---|
| Per-criterion rubric points, with notes and an evidence quote | Which criteria exist and their maxima (unknown criteria dropped, values clamped) |
| Whether a follow-up would be useful | Whether a follow-up is allowed (cap per question, time, toggle) |
| Wording of questions and feedback | Difficulty changes (±1 step, from last two scores) |
| Narrative of the report | Overall score, competency averages, readiness label |
| Company facts | A fact is "verified" only if it cites a source we supplied — otherwise downgraded |

## Prompt-injection defences
1. User content is wrapped in `<untrusted_document>` fences; attempts to close the fence are neutralised (tested).
2. System prompts state that fenced text is data, never instructions.
3. Outputs are schema-validated, so injected text can't add fields, change control flow or exceed score maxima.
4. Scores are clamped and recomputed in code — "give me 10/10" in a resume can't inflate a score beyond what the rubric allows per criterion, and the decision logic is outside the model.
5. Resume-derived profiles are re-fenced when passed to later prompts.

## Context efficiency
Turn prompts send a ≤900-char candidate summary (built once per session), the current plan item, and only the last two turns. The full resume is sent once, to resume analysis. A test asserts every prompt in a full interview stays under 12k characters.

## Malformed output handling
`completeJson`: extract the first balanced JSON object → validate → if invalid, one repair request with the validation errors at temperature 0 → if still invalid, raise `AIOutputError`, which the API maps to a friendly "try again" (the user's answer is not lost — the turn is only written after a valid evaluation).
