import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ApplicationCtx, Repo, SessionRow, TurnRow } from "../interview/service";

/**
 * Supabase implementation of the interview Repo. Every query also filters on user_id —
 * RLS already enforces this, the explicit filter is belt-and-braces.
 */
type DbErr = { message?: string; code?: string; details?: string | null; hint?: string | null };
/** Supabase errors are plain objects and HEAD requests have empty messages — keep every clue. */
export function dbError(e: DbErr, status?: number) {
  const parts = [e.message, e.code && `code=${e.code}`, status && `http=${status}`, e.details, e.hint].filter(Boolean);
  return new Error(`Database error: ${parts.join(" | ") || "unknown"}`);
}

export class SupabaseRepo implements Repo {
  constructor(private db: SupabaseClient) {}

  private must<T>(r: { data: T | null; error: DbErr | null; status?: number }): T {
    if (r.error) throw dbError(r.error, r.status);
    return r.data as T;
  }

  async getApplication(userId: string, id: string): Promise<ApplicationCtx | null> {
    const r = await this.db.from("applications").select("*, resume:resumes(profile)").eq("id", id).eq("user_id", userId).maybeSingle();
    const a = this.must(r) as (Record<string, unknown> & { resume: { profile: unknown } | null }) | null;
    if (!a) return null;
    return { ...(a as unknown as ApplicationCtx), candidate: (a.resume?.profile ?? null) as ApplicationCtx["candidate"] };
  }

  async pastWeaknesses(userId: string, applicationId: string): Promise<string[]> {
    const r = await this.db.from("competency_scores").select("competency, score").eq("user_id", userId).eq("application_id", applicationId)
      .order("created_at", { ascending: false }).limit(30);
    const rows = this.must(r) as { competency: string; score: number }[];
    const latest = new Map<string, number>();
    for (const x of rows) if (!latest.has(x.competency)) latest.set(x.competency, Number(x.score));
    return [...latest.entries()].filter(([, s]) => s < 6).sort((a, b) => a[1] - b[1]).slice(0, 4).map(([c]) => c);
  }

  async createSession(userId: string, s: Omit<SessionRow, "id" | "user_id">) {
    const r = await this.db.from("interview_sessions").insert({
      user_id: userId, application_id: s.application_id, interview_type: s.config.interview_type, difficulty: s.config.difficulty,
      config: s.config, plan: s.plan, state: s.state, status: s.status,
    }).select("id").single();
    return (this.must(r) as { id: string }).id;
  }

  async getSession(userId: string, id: string) {
    const r = await this.db.from("interview_sessions").select("id, user_id, application_id, config, plan, state, status").eq("id", id).eq("user_id", userId).maybeSingle();
    return this.must(r) as SessionRow | null;
  }

  async updateSession(userId: string, id: string, patch: Record<string, unknown>) {
    this.must(await this.db.from("interview_sessions").update(patch).eq("id", id).eq("user_id", userId));
  }

  async insertTurn(userId: string, t: Omit<TurnRow, "id">) {
    const r = await this.db.from("interview_turns").insert({ ...t, user_id: userId }).select("id").single();
    return (this.must(r) as { id: string }).id;
  }

  async updateTurn(userId: string, id: string, patch: Record<string, unknown>) {
    this.must(await this.db.from("interview_turns").update(patch).eq("id", id).eq("user_id", userId));
  }

  async getTurns(userId: string, sessionId: string) {
    const r = await this.db.from("interview_turns").select("*").eq("session_id", sessionId).eq("user_id", userId).order("seq");
    return (this.must(r) as TurnRow[]).map((t) => ({ ...t, score: t.score === null ? null : Number(t.score) }));
  }

  async saveReport(userId: string, sessionId: string, r: Record<string, unknown>) {
    this.must(await this.db.from("reports").upsert({ ...r, user_id: userId, session_id: sessionId }, { onConflict: "session_id" }));
  }

  async saveCompetencyScores(userId: string, sessionId: string, applicationId: string, rows: { competency: string; score: number }[]) {
    if (!rows.length) return;
    this.must(await this.db.from("competency_scores").upsert(rows.map((x) => ({ ...x, user_id: userId, session_id: sessionId, application_id: applicationId })), { onConflict: "session_id,competency" }));
  }

  async countUsage(userId: string, kind: string, sinceIso: string) {
    const r = await this.db.from("usage_events").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("kind", kind).gte("created_at", sinceIso);
    if (r.error) throw dbError(r.error, r.status);
    return r.count ?? 0;
  }

  async logUsage(userId: string, kind: string) {
    this.must(await this.db.from("usage_events").insert({ user_id: userId, kind }));
  }
}
