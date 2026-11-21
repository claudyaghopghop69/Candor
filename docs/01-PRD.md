# Candor — Product Requirements Document (v0.1)

> Working name: **Candor** (an honest, realistic interviewer). Rename freely — it appears only in `src/lib/config.ts` and the docs.

## 1. Problem
Candidates practise with generic question lists. Real interviews are personalised to *their* resume, *this* job description and *this* company, and interviewers probe weak answers. Good mock interviews (coaches, paid tools) are expensive, so the people who most need practice get the least.

## 2. Goal
Help candidates become better prepared for real interviews through realistic practice, personalised feedback and continuous improvement — **free for everyone, permanently**.

## 3. Principles
1. **Personalised, not generic.** Every question traces to the resume, the JD, the company, or the candidate's past weaknesses.
2. **Adaptive.** One question at a time; follow-ups are driven by the actual answer.
3. **Explainable scoring.** Every score comes from a named rubric with per-criterion points and evidence quoted from the answer.
4. **Honest about knowledge.** Company facts are labelled *Verified* (with source), *General industry knowledge*, or *Hypothetical scenario*. Nothing invented is presented as fact.
5. **Free and frugal.** No paywalls, credits or premium tiers. Architecture minimises AI calls per interview.
6. **Private by default.** Original files are not stored; only extracted text and structured profiles. Users can delete everything.

## 4. Users
College students, fresh graduates, experienced professionals, career switchers, and applicants targeting a specific job. Assume low technical sophistication: plain language, sensible defaults, three-click start.

## 5. Journeys
**A — General practice:** role, industry, experience level, background, interview type, optional resume, focus areas → interview.

**B — Specific application (flagship):** company, job title, JD (paste/upload), resume, experience level, interview type, optional round info → JD analysis + Resume-JD match shown first → interview → report. Saved as an *Application* that keeps its own context, sessions and history.

## 6. Functional requirements (summary)
| Area | Requirement |
|---|---|
| Resume | PDF / DOCX / TXT ≤ 5 MB; text extracted server-side; structured Candidate Profile incl. "vulnerabilities" (claims to verify, missing metrics, gaps, transitions). Never assume claims are true; probe, don't accuse. |
| JD | Paste or upload; structured Role Profile (responsibilities, must/nice-to-have, competencies, tools, KPIs, keywords, themes). |
| Match | Strong / partial / missing, transferable skills, concerns, competencies likely assessed, prep areas. Shown before the interview. |
| Company | Optional. MVP: user-supplied notes + model general knowledge, clearly labelled *unverified*. Phase 6: grounded web research with citations. Skippable. |
| Modes | HR, Resume deep-dive, Technical, Functional, Case, Behavioural (STAR), Hiring manager, Full simulation. |
| Engine | Planner builds a competency-based plan; each turn evaluates the answer, decides follow-up vs next, adjusts difficulty, keeps state. Detects vague / unsupported / metric-less / evasive / incorrect answers. |
| Difficulty | Easy / Moderate / Advanced, adjusted dynamically (±1 based on rolling scores). |
| Config | Type, # questions, duration, difficulty, experience, interviewer style (friendly / professional / tough / stress — never abusive), follow-ups on/off, feedback per answer or at end. Defaults provided. |
| Evaluation | Rubrics: Behavioural (STAR 2/2/3/2/1), Technical, Case, Communication. No emotion/body-language inference from text. |
| Report | Overall score, readiness, competency scorecard, per-question feedback (did well, missing, structure, stronger example, concepts), prioritised roadmap tied to JD. |
| Improvement | Retake, practise weak competencies, compare previous vs latest per competency. |
| Applications | Multiple saved applications with status pipeline and notes; strict context isolation. |
| Privacy | RLS on every table, server-side AI calls only, rate limits, prompt-injection defences, self-serve deletion, no training on user data. |

## 7. Non-goals for MVP
Voice, video, body-language analysis, recruiter-side features, mobile apps, scraped "real interview questions" from specific companies.

## 8. Success metrics (measured honestly, no vanity numbers on the site)
- % of started interviews completed
- Retake rate on weak competencies
- Competency score change across sessions
- AI failure rate per turn (< 2%) and p95 turn latency (< 6 s)
- Cost per completed interview (target: $0 on free tiers; < $0.002 if ever on paid inference)

## 9. Key assumptions (made so we can move; flag any you disagree with)
1. Text interviews first; voice later.
2. Email + password and magic-link auth via Supabase.
3. Original uploads are discarded after text extraction.
4. English UI first.
5. Default AI: an open-weight model on a free OpenAI-compatible endpoint (Groq), with Gemini / OpenRouter / self-hosted Ollama as switchable fallbacks.
6. A per-user daily interview cap (default 5/day) protects the free quota from abuse. This is an anti-abuse limit, not a monetisation tier — it is the same for everyone.
