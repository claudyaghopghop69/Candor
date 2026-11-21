/**
 * TEST-ONLY doubles. The scripted LLM returns canned JSON so we can test control flow
 * deterministically. It is never wired into the app.
 */
import type { CompletionRequest, LLMProvider } from "../src/lib/ai/provider";
import type { ApplicationCtx, Repo, SessionRow, TurnRow } from "../src/lib/interview/service";

export class ScriptedLLM implements LLMProvider {
  name = "scripted";
  calls: CompletionRequest[] = [];
  constructor(private responder: (req: CompletionRequest, n: number) => string) {}
  async complete(req: CompletionRequest) { this.calls.push(req); return this.responder(req, this.calls.length); }
}

export class MemoryRepo implements Repo {
  apps = new Map<string, ApplicationCtx & { user_id: string }>();
  sessions = new Map<string, SessionRow & Record<string, unknown>>();
  turns = new Map<string, TurnRow & { user_id: string }>();
  reports = new Map<string, Record<string, unknown>>();
  comp: { user_id: string; competency: string; score: number }[] = [];
  usage: { user_id: string; kind: string; at: string }[] = [];
  private id = 0;
  private nid = () => `id-${++this.id}`;

  async getApplication(u: string, id: string) { const a = this.apps.get(id); return a && a.user_id === u ? a : null; }
  async pastWeaknesses() { return []; }
  async createSession(u: string, s: Omit<SessionRow, "id" | "user_id">) { const id = this.nid(); this.sessions.set(id, { ...s, id, user_id: u }); return id; }
  async getSession(u: string, id: string) { const s = this.sessions.get(id); return s && s.user_id === u ? s : null; }
  async updateSession(u: string, id: string, p: Record<string, unknown>) { const s = await this.getSession(u, id); if (s) Object.assign(s, p); }
  async insertTurn(u: string, t: Omit<TurnRow, "id">) { const id = this.nid(); this.turns.set(id, { ...t, id, user_id: u }); return id; }
  async updateTurn(u: string, id: string, p: Partial<TurnRow>) { const t = this.turns.get(id); if (t && t.user_id === u) Object.assign(t, p); }
  async getTurns(u: string, sid: string) { return [...this.turns.values()].filter((t) => t.session_id === sid && t.user_id === u).sort((a, b) => a.seq - b.seq); }
  async saveReport(_u: string, sid: string, r: Record<string, unknown>) { this.reports.set(sid, r); }
  async saveCompetencyScores(u: string, _s: string, _a: string, rows: { competency: string; score: number }[]) { this.comp.push(...rows.map((r) => ({ ...r, user_id: u }))); }
  async countUsage(u: string, k: string, since: string) { return this.usage.filter((x) => x.user_id === u && x.kind === k && x.at >= since).length; }
  async logUsage(u: string, k: string) { this.usage.push({ user_id: u, kind: k, at: new Date().toISOString() }); }
}
