/**
 * Single source of truth for the shapes that flow through the system.
 * Every AI response is parsed with one of these before it is trusted.
 */
import { z } from "zod";

export const EXPERIENCE_LEVELS = ["student", "fresher", "early_career", "mid_level", "senior", "leadership"] as const;
export const INTERVIEW_TYPES = ["hr", "resume_deep_dive", "technical", "functional", "case", "behavioral", "hiring_manager", "full"] as const;
export const DIFFICULTIES = ["easy", "moderate", "advanced"] as const;
export const STYLES = ["friendly", "professional", "tough", "stress"] as const;
export const RUBRICS = ["behavioral", "technical", "case", "communication"] as const;

export const ExperienceLevel = z.enum(EXPERIENCE_LEVELS);
export const InterviewType = z.enum(INTERVIEW_TYPES);
export const Difficulty = z.enum(DIFFICULTIES);
export const InterviewerStyle = z.enum(STYLES);
export const RubricId = z.enum(RUBRICS);

export type ExperienceLevel = z.infer<typeof ExperienceLevel>;
export type InterviewType = z.infer<typeof InterviewType>;
export type Difficulty = z.infer<typeof Difficulty>;
export type InterviewerStyle = z.infer<typeof InterviewerStyle>;
export type RubricId = z.infer<typeof RubricId>;

const str = (max = 400) => z.string().trim().max(max);
const list = (max = 30, len = 300) => z.array(str(len)).max(max).default([]);

// ───────── Candidate Profile (from resume) ─────────
export const CandidateProfile = z.object({
  name: str(120).nullable().default(null),
  headline: str(300).default(""),
  education: z.array(z.object({ institution: str(200), degree: str(200), period: str(60).default(""), details: str(400).default("") })).max(10).default([]),
  experience: z.array(z.object({
    organization: str(200), title: str(200), period: str(60).default(""), type: z.enum(["job", "internship", "project", "volunteer", "other"]).default("job"),
    highlights: list(10, 400),
  })).max(20).default([]),
  projects: z.array(z.object({ name: str(200), summary: str(600), skills: list(15, 80) })).max(15).default([]),
  certifications: list(20, 200),
  technical_skills: list(50, 80),
  functional_skills: list(50, 80),
  achievements: list(20, 400),
  leadership: list(15, 400),
  extracurriculars: list(15, 300),
  industries: list(10, 80),
  quantified_achievements: list(20, 400),
  career_progression: str(800).default(""),
  vulnerabilities: z.array(z.object({
    kind: z.enum(["skill_to_verify", "project_depth", "missing_metrics", "career_transition", "gap", "certification_application", "inconsistency"]),
    detail: str(400),
    suggested_probe: str(300),
  })).max(15).default([]),
});
export type CandidateProfile = z.infer<typeof CandidateProfile>;

// ───────── Role Profile (from JD) ─────────
export const RoleProfile = z.object({
  title: str(200),
  seniority: str(80).default(""),
  responsibilities: list(25),
  mandatory_qualifications: list(20),
  preferred_qualifications: list(20),
  technical_competencies: list(25, 120),
  functional_competencies: list(25, 120),
  behavioral_competencies: list(15, 120),
  industry_knowledge: list(15, 200),
  tools: list(25, 80),
  leadership_expectations: list(10),
  kpis: list(15, 200),
  keywords: list(40, 60),
  interview_themes: list(15),
});
export type RoleProfile = z.infer<typeof RoleProfile>;

// ───────── Resume–JD Match ─────────
export const MatchReport = z.object({
  fit_summary: str(800),
  strong_matches: z.array(z.object({ requirement: str(300), evidence: str(400) })).max(20).default([]),
  partial_matches: z.array(z.object({ requirement: str(300), evidence: str(400), gap: str(300) })).max(20).default([]),
  missing: z.array(z.object({ requirement: str(300), how_to_prepare: str(400) })).max(20).default([]),
  transferable_skills: list(15),
  concerns: list(10),
  likely_competencies: list(15, 120),
  prep_areas: list(10),
});
export type MatchReport = z.infer<typeof MatchReport>;

// ───────── Company context (every fact carries provenance) ─────────
export const Provenance = z.enum(["verified", "general_knowledge", "user_provided", "hypothetical"]);
export const CompanyFact = z.object({ topic: str(80), fact: str(500), provenance: Provenance, source_url: z.string().url().nullable().default(null) });
export const CompanyProfile = z.object({ facts: z.array(CompanyFact).max(40).default([]), interview_topics: list(20) });
export type CompanyProfile = z.infer<typeof CompanyProfile>;

// ───────── Interview configuration ─────────
export const InterviewConfig = z.object({
  interview_type: InterviewType.default("full"),
  difficulty: Difficulty.default("moderate"),
  question_count: z.number().int().min(3).max(20).default(8),
  duration_minutes: z.number().int().min(5).max(90).default(30),
  style: InterviewerStyle.default("professional"),
  follow_ups: z.boolean().default(true),
  max_follow_ups_per_question: z.number().int().min(0).max(3).default(2),
  feedback_timing: z.enum(["after_each", "at_end"]).default("at_end"),
  adaptive_difficulty: z.boolean().default(true),
});
export type InterviewConfig = z.infer<typeof InterviewConfig>;

// ───────── Plan ─────────
export const PlanItem = z.object({
  competency: str(80),
  category: InterviewType.exclude(["full"]),
  rubric: RubricId,
  intent: str(400),          // what this question should find out, and why (ties to resume/JD/company)
  question: str(1000),       // draft wording; refined adaptively at run time, used as-is if a turn falls back
  source: z.enum(["resume", "jd", "company", "role", "weakness", "general"]),
});
export type PlanItem = z.infer<typeof PlanItem>;
export const InterviewPlan = z.object({
  opening_line: str(600),
  items: z.array(PlanItem).min(3).max(20),
  first_question: str(1200),
});
export type InterviewPlan = z.infer<typeof InterviewPlan>;

// ───────── Turn evaluation (one AI call per answer: evaluate + decide + next question) ─────────
export const CriterionScore = z.object({ criterion: str(60), score: z.number(), max: z.number().positive(), note: str(300).default("") });
export const AnswerFlags = z.array(z.enum([
  "vague", "unsupported_claim", "no_metrics", "low_ownership", "missing_reasoning", "incorrect_concept",
  "weak_example", "too_theoretical", "contradiction", "evasive", "off_topic", "strong",
])).max(8).default([]);

export const TurnResult = z.object({
  evaluation: z.object({
    criteria: z.array(CriterionScore).min(1).max(10),
    flags: AnswerFlags,
    did_well: list(5),
    missing: list(6),
    evidence_quote: str(300).default(""),
  }),
  decision: z.enum(["follow_up", "next", "end"]),
  follow_up_reason: str(300).default(""),
  next_question: str(1200),
  brief_feedback: str(600).default(""),   // shown only if feedback_timing = after_each
});
export type TurnResult = z.infer<typeof TurnResult>;

// ───────── Final report ─────────
export const Report = z.object({
  readiness: z.enum(["not_ready", "needs_work", "almost_ready", "ready"]),
  summary: str(1200),
  strengths: list(6),
  weaknesses: list(6),
  per_question: z.array(z.object({
    seq: z.number().int(),
    why_it_matters: str(400).default(""),
    suggested_structure: list(6),
    stronger_answer_example: str(1500),
    concepts_to_revise: list(6, 120),
  })).max(40),
  roadmap: z.array(z.object({ priority: z.number().int().min(1).max(10), title: str(160), why: str(400), actions: list(5) })).min(1).max(8),
});
export type Report = z.infer<typeof Report>;
