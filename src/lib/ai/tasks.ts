/**
 * The application-level AI interface (what the PRD calls "AIProvider").
 * Works with any LLMProvider — Groq, Gemini, Ollama, or a test double.
 */
import { CandidateProfile, CompanyProfile, InterviewPlan, MatchReport, Report, RoleProfile, TurnResult } from "../schemas";
import type { CandidateProfile as TCandidate, CompanyProfile as TCompany, InterviewPlan as TPlan, RoleProfile as TRole } from "../schemas";
import {
  companyContextPrompt, jdAnalysisPrompt, matchPrompt, planPrompt, reportPrompt, resumeAnalysisPrompt, turnPrompt,
  type PlanContext, type Prompt, type TurnContext,
} from "../prompts/templates";
import { completeJson } from "./json";
import type { LLMProvider } from "./provider";

export class InterviewAI {
  constructor(private llm: LLMProvider) {}

  private run<T>(p: Prompt, schema: Parameters<typeof completeJson<T>>[2], tier: "fast" | "smart", maxTokens: number, temperature = 0.2) {
    return completeJson<T>(this.llm, { system: p.system, user: p.user, tier, maxTokens, temperature }, schema);
  }

  analyzeResume(text: string) { return this.run(resumeAnalysisPrompt(text), CandidateProfile, "fast", 3000, 0); }
  analyzeJobDescription(text: string, jobTitle: string) { return this.run(jdAnalysisPrompt(text, jobTitle), RoleProfile, "fast", 2000, 0); }
  summarizeCompany(company: string, jobTitle: string, notes: string | null, sources: { url: string; text: string }[] = []) {
    return this.run(companyContextPrompt(company, jobTitle, notes, sources), CompanyProfile, "fast", 1800, 0).then((cp): TCompany => ({
      ...cp,
      // Defence in depth: nothing is "verified" unless it points at a supplied source.
      facts: cp.facts.map((f) => (f.provenance === "verified" && !sources.some((s) => s.url === f.source_url) ? { ...f, provenance: "general_knowledge", source_url: null } : f)),
    }));
  }
  matchCandidate(candidate: TCandidate | null, role: TRole, experience: string) { return this.run(matchPrompt(candidate, role, experience), MatchReport, "smart", 2200); }

  async planInterview(ctx: PlanContext): Promise<TPlan> {
    const plan = await this.run(planPrompt(ctx), InterviewPlan, "smart", 2200, 0.5);
    const type = ctx.config.interview_type;
    const items = plan.items.slice(0, ctx.config.question_count).map((it) => (type !== "full" ? { ...it, category: type } : it));
    return { ...plan, items: items as TPlan["items"] };
  }

  runTurn(ctx: TurnContext) { return this.run(turnPrompt(ctx), TurnResult, "smart", 1200, 0.4); }
  generateReport(args: Parameters<typeof reportPrompt>[0]) { return this.run(reportPrompt(args), Report, "smart", 4000, 0.3); }
}
