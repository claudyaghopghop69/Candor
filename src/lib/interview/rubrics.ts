/**
 * Rubrics are defined in code, not by the model. The model scores against these
 * exact criteria; scoring.ts discards anything else and clamps to the maxima.
 */
import type { RubricId } from "../schemas";

export interface Criterion { id: string; label: string; max: number; guide: string }
export interface Rubric { id: RubricId; label: string; criteria: Criterion[] }

export const RUBRICS: Record<RubricId, Rubric> = {
  behavioral: {
    id: "behavioral", label: "Behavioural (STAR)",
    criteria: [
      { id: "situation", label: "Situation clarity", max: 2, guide: "Specific context: when, where, what was at stake." },
      { id: "task", label: "Task / responsibility", max: 2, guide: "The candidate's own responsibility, distinct from the team's." },
      { id: "actions", label: "Actions", max: 3, guide: "Concrete steps the candidate personally took, with reasoning. 'We' without 'I' scores low." },
      { id: "result", label: "Result", max: 2, guide: "Outcome, ideally quantified, and attributable to the actions." },
      { id: "reflection", label: "Learning / reflection", max: 1, guide: "What they learned or would do differently." },
    ],
  },
  technical: {
    id: "technical", label: "Technical / domain",
    criteria: [
      { id: "accuracy", label: "Conceptual accuracy", max: 3, guide: "Are the concepts and facts correct? Any error caps this criterion at 1." },
      { id: "depth", label: "Depth of knowledge", max: 2, guide: "Goes beyond definitions: trade-offs, edge cases, why." },
      { id: "application", label: "Application", max: 2, guide: "Connects the concept to a realistic situation in this role." },
      { id: "reasoning", label: "Logical reasoning", max: 1, guide: "Steps follow from each other." },
      { id: "problem_solving", label: "Problem-solving", max: 1, guide: "Approaches the problem systematically." },
      { id: "communication", label: "Communication", max: 1, guide: "Clear and well structured." },
    ],
  },
  case: {
    id: "case", label: "Case interview",
    criteria: [
      { id: "structuring", label: "Problem structuring", max: 2, guide: "MECE-ish framework tailored to the problem, not a memorised template." },
      { id: "clarifying", label: "Clarifying questions", max: 1, guide: "Asks or states what needs clarifying before solving." },
      { id: "assumptions", label: "Assumptions", max: 1, guide: "States reasonable, explicit assumptions." },
      { id: "analysis", label: "Analytical reasoning", max: 2, guide: "Prioritises drivers, uses evidence." },
      { id: "calculations", label: "Calculations", max: 1, guide: "Correct maths, sanity-checked. Give full marks if no maths was required yet." },
      { id: "judgment", label: "Business judgment", max: 1, guide: "Commercially sensible, aware of constraints." },
      { id: "recommendation", label: "Recommendation", max: 1, guide: "Clear answer with risks and next steps." },
      { id: "communication", label: "Communication", max: 1, guide: "Signposted, top-down." },
    ],
  },
  communication: {
    id: "communication", label: "Communication",
    criteria: [
      { id: "clarity", label: "Clarity", max: 2, guide: "Easy to follow." },
      { id: "conciseness", label: "Conciseness", max: 2, guide: "No padding or repetition." },
      { id: "structure", label: "Structure", max: 2, guide: "Has a beginning, middle, end, or a clear framework." },
      { id: "relevance", label: "Relevance", max: 2, guide: "Tailored to this role and company." },
      { id: "answered", label: "Answered the question", max: 2, guide: "Actually addresses what was asked." },
    ],
  },
};

/** Compact text form for prompts — keeps token use low. */
export function rubricForPrompt(id: RubricId): string {
  const r = RUBRICS[id];
  return `${r.label} rubric (total 10):\n` + r.criteria.map((c) => `- ${c.id} (0–${c.max}): ${c.guide}`).join("\n");
}
