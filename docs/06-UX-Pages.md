# UI/UX Page Structure

**Direction:** calm, editorial, trustworthy — warm paper background, one deep-green accent, serif headings (Source Serif 4) with Inter body text. Few cards, generous spacing, no gradients, no fake stats or testimonials, no dead buttons. Tokens in `src/app/globals.css`; components in `src/components/ui.tsx`.

| # | Page | Route | Status |
|---|---|---|---|
| 1 | Landing | `/` | ✅ built |
| 2–3 | Sign up / Log in | `/signup`, `/login` | ✅ built (email + password, email confirmation) |
| 4 | Dashboard | `/dashboard` | ✅ built — CTAs, applications, focus areas with deltas, recent interviews, empty states |
| 5–6 | Candidate profile / Resume upload | inside `/applications/new` | ✅ upload / paste / reuse saved; standalone profile page is Phase 5 |
| 7 | Application creation | `/applications/new?mode=company\|general` | ✅ built (Journey A & B) |
| 8 | Company research | section on `/applications/[id]` | ✅ labelled context; web-grounded research is Phase 6 |
| 9–10 | JD analysis, Resume–JD match | sections on `/applications/[id]` | ✅ built |
| 11 | Interview configuration | `/applications/[id]` | ✅ defaults + "More options" |
| 12 | Interview screen | `/interview/[id]` | ✅ progress, type, competency, timer, skip, end, follow-up label, resumable |
| 13–15 | Results, per-question feedback, roadmap | `/interview/[id]/report` | ✅ one page, collapsible questions |
| 16 | Interview history | dashboard + application page | ✅ |
| 17 | Application dashboard | `/applications/[id]` | ✅ status pipeline + progress by competency |
| 18 | Settings | — | ⬜ Phase 5 (default interview preferences) |
| 19 | Privacy & data | `/settings/privacy` | ✅ plain-language policy + 3 deletion scopes |

## First-time flow (target: interview starts within ~2 minutes)
Sign up → Dashboard → "Prepare for a specific job" → company, title, JD, resume → *Analyse* (10–30 s, progress text) → match report + "Start interview" with defaults → interview → report → "Practise again" (automatically prioritises weak competencies).

## Accessibility
Skip link, visible focus rings, labelled inputs, `role="meter"` score bars, `aria-live` for new interviewer messages, reduced-motion respected, all colour pairs ≥ 4.5:1 on paper.
