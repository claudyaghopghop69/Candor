# MVP Prioritisation & Development Roadmap

## MVP (must work end-to-end before anything else)
| # | Feature | Why it is MVP |
|---|---|---|
| 1 | Auth (sign up / log in / log out) | Needed to save profiles and progress |
| 2 | Resume upload → text → Candidate Profile | Personalisation foundation |
| 3 | JD paste → Role Profile → Match report | Flagship Journey B |
| 4 | Interview config with defaults | 1-click start |
| 5 | Adaptive interview engine (plan, one-at-a-time, follow-ups, difficulty) | Core intelligence |
| 6 | Rubric evaluation per answer | Trustworthy scoring |
| 7 | Final report + roadmap | The value users take away |
| 8 | Applications list (company + role + sessions) | Prepare for several jobs |
| 9 | Delete my data | Privacy is a core requirement |

## Post-MVP
- Practise weak competencies / retake, progress comparison (Phase 5)
- Grounded company research with citations (Phase 6)
- Case-interview calculator scratchpad, timers per question
- Voice input (browser Web Speech API first — free, on-device where supported)
- Multi-language UI

## Roadmap & status
| Phase | Scope | Status |
|---|---|---|
| 0 Planning | PRD, architecture, schema, prompts, UX, roadmap | ✅ Done (this repo) |
| 1 Foundation | Next.js app, design system, landing, auth, dashboard shell, DB | 🟡 Code written; needs `npm install` + Supabase project on your machine |
| 2 Resume & JD | Upload, validation, extraction, analysis, match | 🟡 Code written; extraction needs live test with real files |
| 3 Interview engine | Planner, state, turns, follow-ups, difficulty | 🟢 Engine logic unit-tested; UI written |
| 4 Evaluation | Rubrics, scoring, report, roadmap | 🟢 Scoring math tested; report prompt written |
| 5 Applications | Status pipeline, history, progress comparison | 🟡 Data model + list done; progress view pending |
| 6 Company intel | Web-grounded research | ⬜ Not started (MVP uses labelled user notes) |
| 7 Testing | Unit, integration, RLS, upload, e2e | 🟡 Unit + schema/RLS tests done; e2e pending |
| 8 Deployment | Hosting, env, migrations, docs | ⬜ Not started |

See `PROGRESS.md` for the live tracker.
