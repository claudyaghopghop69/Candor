# Database Schema

Source of truth: `supabase/migrations/0001_init.sql` (tested on PostgreSQL 16; Supabase runs 15+).

```
auth.users ─┬─ profiles (1:1, auto-created by trigger)
            ├─ resumes ──────────────┐ (text + structured profile; no files)
            ├─ applications ─────────┤ resume_id → resumes   (one per target job / practice track)
            │     └─ interview_sessions (config, plan, engine state, score)
            │            ├─ interview_turns   (question + answer + evaluation, 1 row per turn)
            │            ├─ reports           (1:1 with session)
            │            └─ competency_scores (1 row per competency per session → progress)
            └─ usage_events (rate limiting; no content)
view: competency_progress  → latest vs previous score per competency
```

## Design decisions
- **Questions and answers share one table** (`interview_turns`). They are strictly 1:1 here, so a join on every read buys nothing.
- **Composite foreign keys** `(child.parent_id, child.user_id) → parent(id, user_id)`: a row can only reference a parent owned by the same user. Tested: user B cannot link user A's resume even by guessing its ID.
- **RLS on every table**, `user_id = auth.uid()`. `usage_events` allows insert/select only — users can't delete events to reset their limits.
- **Cascading deletes** power "delete my data": removing an application removes its sessions, turns, reports and scores.
- **Length checks** on every text column cap storage and abuse.
- **Company profiles** are stored per application (JSON with a provenance label on each fact) for the MVP. A shared, cited company cache across users is a Phase 6 option — it would contain only public, sourced facts, never user notes.

## Tests (`npm run db:test`)
| Check | Result |
|---|---|
| Migration applies cleanly | ✅ |
| Profile auto-created on sign-up | ✅ |
| User B can't read A's resumes / applications | ✅ |
| User B can't insert rows owned by A | ✅ |
| User B can't attach A's resume to their application | ✅ |
| User B's update on A's rows affects 0 rows | ✅ |
| Usage events can't be deleted by users | ✅ |
| Deleting an application cascades to sessions + scores | ✅ |
