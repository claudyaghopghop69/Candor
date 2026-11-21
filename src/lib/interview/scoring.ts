import type { RubricId, TurnResult } from "../schemas";
import { RUBRICS } from "./rubrics";

export interface ScoredCriterion { id: string; label: string; score: number; max: number; note: string }
export interface AnswerScore { total: number; criteria: ScoredCriterion[] } // total is 0–10

const round = (n: number, dp = 1) => Math.round(n * 10 ** dp) / 10 ** dp;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * Turn the model's criterion scores into a trustworthy score:
 * - only criteria defined in our rubric count (unknown ones are dropped)
 * - each score is clamped to [0, max] using OUR max, not the model's
 * - criteria the model forgot score 0 (and are flagged in the note)
 */
export function scoreAnswer(rubric: RubricId, evaluation: TurnResult["evaluation"]): AnswerScore {
  const byId = new Map(evaluation.criteria.map((c) => [c.criterion.toLowerCase().trim(), c]));
  const criteria = RUBRICS[rubric].criteria.map((def) => {
    const got = byId.get(def.id);
    const score = got && Number.isFinite(got.score) ? clamp(got.score, 0, def.max) : 0;
    return { id: def.id, label: def.label, max: def.max, score: round(score, 2), note: got ? got.note : "Not demonstrated in the answer." };
  });
  const total = criteria.reduce((s, c) => s + c.score, 0);
  return { total: round(clamp(total, 0, 10)), criteria };
}

export interface ScoredTurn { competency: string; score: number | null; skipped: boolean }

/** Average per competency (skipped questions count as 0 — they are real gaps). */
export function competencyScores(turns: ScoredTurn[]): { competency: string; score: number; count: number }[] {
  const acc = new Map<string, { sum: number; count: number }>();
  for (const t of turns) {
    const v = t.skipped ? 0 : t.score;
    if (v === null) continue;
    const a = acc.get(t.competency) ?? { sum: 0, count: 0 };
    a.sum += v; a.count += 1; acc.set(t.competency, a);
  }
  return [...acc.entries()].map(([competency, { sum, count }]) => ({ competency, score: round(sum / count), count }));
}

/** Overall 0–100: mean of competency averages, so a competency asked 4 times doesn't dominate. */
export function overallScore(turns: ScoredTurn[]): number {
  const comps = competencyScores(turns);
  if (comps.length === 0) return 0;
  return Math.round((comps.reduce((s, c) => s + c.score, 0) / comps.length) * 10);
}

export function readinessFromScore(score100: number): "not_ready" | "needs_work" | "almost_ready" | "ready" {
  if (score100 >= 80) return "ready";
  if (score100 >= 65) return "almost_ready";
  if (score100 >= 45) return "needs_work";
  return "not_ready";
}
