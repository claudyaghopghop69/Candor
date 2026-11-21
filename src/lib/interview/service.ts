/**
 * Orchestrates one interview: plan → turns → finish → report.
 * Storage is behind `Repo` (Supabase in production, in-memory in tests).
 */
import type { CandidateProfile, CompanyProfile, InterviewConfig, InterviewPlan, MatchReport, RoleProfile, TurnResult } from "../schemas";
import { InterviewConfig as ConfigSchema } from "../schemas";
import type { InterviewAI } from "../ai/tasks";
import { summarizeCandidate } from "../prompts/templates";
import { advance, endByUser, initialState, progress, type EngineState } from "./engine";
import { competencyScores, overallScore, readinessFromScore, scoreAnswer } from "./scoring";

export interface ApplicationCtx {
  id: string; kind: "general" | "company"; company_name: string | null; job_title: string; industry: string | null;
  experience_level: string; background: string | null; focus_areas: string[]; round_info: string | null;
  role_profile: RoleProfile | null; match_report: MatchReport | null; company_profile: CompanyProfile | null;
  candidate: CandidateProfile | null;
}
export interface SessionRow {
  id: string; user_id: string; application_id: string; config: InterviewConfig; plan: InterviewPlan;
  state: EngineState & { candidateSummary: string }; status: "in_progress" | "completed" | "abandoned";
}
export interface TurnRow {
  id: string; session_id: string; seq: number; plan_index: number; is_follow_up: boolean; question: string;
  competency: string; category: string; difficulty: string; rubric: string;
  answer: string | null; skipped: boolean; evaluation: (TurnResult["evaluation"] & { scored: ReturnType<typeof scoreAnswer> }) | null; score: number | null;
}
export interface Repo {
  getApplication(userId: string, id: string): Promise<ApplicationCtx | null>;
  pastWeaknesses(userId: string, applicationId: string): Promise<string[]>;
  createSession(userId: string, s: Omit<SessionRow, "id" | "user_id">): Promise<string>;
  getSession(userId: string, id: string): Promise<SessionRow | null>;
  updateSession(userId: string, id: string, patch: Partial<Pick<SessionRow, "state" | "status">> & { overall_score?: number; completed_at?: string }): Promise<void>;
  insertTurn(userId: string, t: Omit<TurnRow, "id">): Promise<string>;
  updateTurn(userId: string, id: string, patch: Partial<TurnRow> & { answered_at?: string }): Promise<void>;
  getTurns(userId: string, sessionId: string): Promise<TurnRow[]>;
  saveReport(userId: string, sessionId: string, r: Record<string, unknown>): Promise<void>;
  saveCompetencyScores(userId: string, sessionId: string, applicationId: string, rows: { competency: string; score: number }[]): Promise<void>;
  countUsage(userId: string, kind: string, sinceIso: string): Promise<number>;
  logUsage(userId: string, kind: string): Promise<void>;
}

export class LimitError extends Error {}
export class NotFoundError extends Error {}

export interface Limits { interviewsPerDay: number; turnsPerMinute: number }
export const DEFAULT_LIMITS: Limits = { interviewsPerDay: 5, turnsPerMinute: 6 };

export class InterviewService {
  constructor(private repo: Repo, private ai: InterviewAI, private limits: Limits = DEFAULT_LIMITS, private now: () => number = Date.now) {}

  async start(userId: string, applicationId: string, rawConfig: unknown) {
    const dayAgo = new Date(this.now() - 86400000).toISOString();
    if ((await this.repo.countUsage(userId, "interview_start", dayAgo)) >= this.limits.interviewsPerDay)
      throw new LimitError(`You've reached today's limit of ${this.limits.interviewsPerDay} interviews. This keeps the platform free for everyone — please come back tomorrow.`);

    const app = await this.repo.getApplication(userId, applicationId);
    if (!app) throw new NotFoundError("Application not found");
    const config = ConfigSchema.parse(rawConfig ?? {});

    const plan = await this.ai.planInterview({
      jobTitle: app.job_title, company: app.company_name, industry: app.industry, experience: app.experience_level,
      background: app.background, focusAreas: app.focus_areas, roundInfo: app.round_info,
      candidate: app.candidate, role: app.role_profile, companyProfile: app.company_profile,
      pastWeaknesses: await this.repo.pastWeaknesses(userId, applicationId), config,
    });
    await this.repo.logUsage(userId, "interview_start");

    const state = { ...initialState(config, this.now()), candidateSummary: summarizeCandidate(app.candidate, app.background) };
    const sessionId = await this.repo.createSession(userId, { application_id: app.id, config, plan, state, status: "in_progress" });
    const item = plan.items[0];
    await this.repo.insertTurn(userId, {
      session_id: sessionId, seq: 1, plan_index: 0, is_follow_up: false, question: plan.first_question,
      competency: item.competency, category: item.category, difficulty: config.difficulty, rubric: item.rubric,
      answer: null, skipped: false, evaluation: null, score: null,
    });
    return { sessionId, opening: plan.opening_line, question: plan.first_question, competency: item.competency, category: item.category, progress: progress(state, plan) };
  }

  async answer(userId: string, sessionId: string, input: { answer: string; skipped: boolean }) {
    const minuteAgo = new Date(this.now() - 60000).toISOString();
    if ((await this.repo.countUsage(userId, "turn", minuteAgo)) >= this.limits.turnsPerMinute)
      throw new LimitError("You're answering very quickly — please wait a few seconds and try again.");

    const session = await this.repo.getSession(userId, sessionId);
    if (!session) throw new NotFoundError("Interview not found");
    if (session.status !== "in_progress") throw new LimitError("This interview has already ended.");
    const app = await this.repo.getApplication(userId, session.application_id);
    if (!app) throw new NotFoundError("Application not found");

    const turns = await this.repo.getTurns(userId, sessionId);
    const current = turns.find((t) => t.answer === null && !t.skipped);
    if (!current) throw new LimitError("No open question.");

    const { config, plan } = session;
    const answerText = input.skipped ? "" : input.answer.trim();
    const item = plan.items[current.plan_index];

    // Work out what happens next if we move on, so the single AI call can write that question.
    const lookahead = advance(session.state, plan, config, { score: null, skipped: false, suggestion: "next", wasFollowUp: current.is_follow_up }, this.now());
    const nextItem = lookahead.next.kind === "ask" ? plan.items[lookahead.next.planIndex] : null;
    const canFollowUp = config.follow_ups && session.state.followUpsOnCurrent < config.max_follow_ups_per_question;

    let result: TurnResult | null = null;
    let scored: ReturnType<typeof scoreAnswer> | null = null;
    if (!input.skipped) {
      await this.repo.logUsage(userId, "turn");
      result = await this.ai.runTurn({
        config, jobTitle: app.job_title, company: app.company_name, experience: app.experience_level,
        candidateSummary: session.state.candidateSummary, currentItem: item, currentQuestion: current.question,
        isFollowUp: current.is_follow_up, answer: answerText,
        recent: turns.filter((t) => t.answer).slice(-2).map((t) => ({ q: t.question, a: t.answer! })),
        nextItem, nextDifficulty: lookahead.next.kind === "ask" ? lookahead.next.difficulty : session.state.difficulty, canFollowUp,
      });
      scored = scoreAnswer(item.rubric, result.evaluation);
    }

    await this.repo.updateTurn(userId, current.id, {
      answer: input.skipped ? null : answerText, skipped: input.skipped, score: scored ? scored.total : null,
      evaluation: result && scored ? { ...result.evaluation, scored } : null, answered_at: new Date(this.now()).toISOString(),
    });

    const { state, next } = advance(session.state, plan, config, {
      score: scored ? scored.total : null, skipped: input.skipped, suggestion: result?.decision ?? "next", wasFollowUp: current.is_follow_up,
    }, this.now());
    const newState = { ...state, candidateSummary: session.state.candidateSummary };
    const feedback = config.feedback_timing === "after_each" && result ? { text: result.brief_feedback, score: scored!.total } : null;

    if (next.kind === "end") {
      await this.repo.updateSession(userId, sessionId, { state: newState });
      const closing = lookahead.next.kind === "end" && result?.decision === "next" ? result.next_question : "Thank you — that's the end of the interview. Your report is being prepared.";
      return { ended: true as const, reason: next.reason, closing, feedback };
    }

    // Skipped answers have no AI call, so the next question falls back to the plan's draft wording.
    // Use the model's question only if it was written for the step the engine actually chose.
    const modelMatches = result !== null && (result.decision === "follow_up") === next.isFollowUp;
    const nextQ = modelMatches ? result!.next_question : plan.items[next.planIndex].question;
    const nItem = plan.items[next.planIndex];
    await this.repo.insertTurn(userId, {
      session_id: sessionId, seq: newState.seq, plan_index: next.planIndex, is_follow_up: next.isFollowUp, question: nextQ,
      competency: nItem.competency, category: nItem.category, difficulty: next.difficulty, rubric: nItem.rubric,
      answer: null, skipped: false, evaluation: null, score: null,
    });
    await this.repo.updateSession(userId, sessionId, { state: newState });
    return { ended: false as const, question: nextQ, isFollowUp: next.isFollowUp, competency: nItem.competency, category: nItem.category, difficulty: next.difficulty, progress: progress(newState, plan), feedback };
  }

  async end(userId: string, sessionId: string) {
    const s = await this.repo.getSession(userId, sessionId);
    if (!s) throw new NotFoundError("Interview not found");
    if (s.status === "in_progress") await this.repo.updateSession(userId, sessionId, { state: { ...endByUser(s.state), candidateSummary: s.state.candidateSummary } });
  }

  /** Compute scores in code, then ask the model to explain them and build the roadmap. */
  async finish(userId: string, sessionId: string) {
    const s = await this.repo.getSession(userId, sessionId);
    if (!s) throw new NotFoundError("Interview not found");
    const app = await this.repo.getApplication(userId, s.application_id);
    if (!app) throw new NotFoundError("Application not found");
    const turns = (await this.repo.getTurns(userId, sessionId)).filter((t) => t.answer !== null || t.skipped);
    if (turns.length === 0) {
      await this.repo.updateSession(userId, sessionId, { status: "abandoned" });
      return null;
    }
    const scoredTurns = turns.map((t) => ({ competency: t.competency, score: t.score, skipped: t.skipped }));
    const comps = competencyScores(scoredTurns);
    const overall = overallScore(scoredTurns);

    const narrative = await this.ai.generateReport({
      jobTitle: app.job_title, company: app.company_name, overallScore: overall, competencies: comps.map(({ competency, score }) => ({ competency, score })),
      turns: turns.map((t) => ({ seq: t.seq, question: t.question, answer: t.answer ?? "", score: t.score, skipped: t.skipped, missing: t.evaluation?.missing ?? [], flags: t.evaluation?.flags ?? [] })),
      role: app.role_profile, prepAreas: app.match_report?.prep_areas ?? [],
    });

    const report = {
      overall_score: overall,
      readiness: readinessFromScore(overall),   // computed, not taken from the model
      summary: narrative.summary,
      competency_scores: comps,
      strengths: narrative.strengths,
      weaknesses: narrative.weaknesses,
      roadmap: { items: narrative.roadmap.sort((a, b) => a.priority - b.priority), per_question: narrative.per_question },
    };
    await this.repo.saveReport(userId, sessionId, report);
    await this.repo.saveCompetencyScores(userId, sessionId, app.id, comps.map(({ competency, score }) => ({ competency, score })));
    await this.repo.updateSession(userId, sessionId, { status: "completed", overall_score: overall, completed_at: new Date(this.now()).toISOString() });
    return report;
  }
}

