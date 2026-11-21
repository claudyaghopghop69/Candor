/**
 * The adaptive interview engine — pure functions, no I/O.
 * The model *suggests* (follow up / move on, scores); this code *decides*,
 * so limits on follow-ups, length, time and difficulty can't be talked around.
 */
import type { Difficulty, InterviewConfig, InterviewPlan, TurnResult } from "../schemas";
import { DIFFICULTIES } from "../schemas";

export interface EngineState {
  cursor: number;              // index into plan.items for the current question
  seq: number;                 // number of questions asked so far (incl. follow-ups)
  followUpsOnCurrent: number;
  difficulty: Difficulty;
  window: number[];            // recent main-answer scores for difficulty adaptation
  startedAtMs: number;
  done: boolean;
  endReason: EndReason | null;
}
export type EndReason = "plan_complete" | "time_up" | "turn_cap" | "user_ended";

export type NextStep =
  | { kind: "ask"; planIndex: number; isFollowUp: boolean; difficulty: Difficulty; difficultyChanged: boolean }
  | { kind: "end"; reason: EndReason };

export function initialState(config: InterviewConfig, nowMs: number): EngineState {
  return { cursor: 0, seq: 1, followUpsOnCurrent: 0, difficulty: config.difficulty, window: [], startedAtMs: nowMs, done: false, endReason: null };
}

export function turnCap(config: InterviewConfig, plan: InterviewPlan): number {
  return plan.items.length * (1 + (config.follow_ups ? config.max_follow_ups_per_question : 0));
}

function shift(d: Difficulty, by: -1 | 1): Difficulty {
  const i = DIFFICULTIES.indexOf(d);
  return DIFFICULTIES[Math.min(DIFFICULTIES.length - 1, Math.max(0, i + by))];
}

/** Decide difficulty from the last two main answers: ≥8 avg → harder, ≤4 → easier. */
export function adaptDifficulty(current: Difficulty, window: number[]): { difficulty: Difficulty; window: number[]; changed: boolean } {
  if (window.length < 2) return { difficulty: current, window, changed: false };
  const avg = (window[window.length - 1] + window[window.length - 2]) / 2;
  const next = avg >= 8 ? shift(current, 1) : avg <= 4 ? shift(current, -1) : current;
  return next === current ? { difficulty: current, window, changed: false } : { difficulty: next, window: [], changed: true };
}

export interface TurnInput {
  score: number | null;            // 0–10, null if not evaluated
  skipped: boolean;
  suggestion: TurnResult["decision"] | null;
  wasFollowUp: boolean;
}

export function advance(state: EngineState, plan: InterviewPlan, config: InterviewConfig, input: TurnInput, nowMs: number): { state: EngineState; next: NextStep } {
  if (state.done) return { state, next: { kind: "end", reason: state.endReason ?? "plan_complete" } };

  const elapsedMin = (nowMs - state.startedAtMs) / 60000;
  const timeUp = elapsedMin >= config.duration_minutes;
  const s: EngineState = { ...state, window: [...state.window] };

  // Difficulty adapts on main (non-follow-up) answers only, so a probing follow-up doesn't skew it.
  let difficultyChanged = false;
  if (config.adaptive_difficulty && !input.skipped && !input.wasFollowUp && input.score !== null) {
    s.window.push(input.score);
    const a = adaptDifficulty(s.difficulty, s.window);
    s.difficulty = a.difficulty; s.window = a.window; difficultyChanged = a.changed;
  }

  const end = (reason: EndReason) => ({ state: { ...s, done: true, endReason: reason }, next: { kind: "end", reason } as NextStep });

  if (s.seq >= turnCap(config, plan)) return end("turn_cap");

  const canFollowUp = config.follow_ups && !input.skipped && !timeUp && input.suggestion === "follow_up" && s.followUpsOnCurrent < config.max_follow_ups_per_question;

  if (canFollowUp) {
    s.followUpsOnCurrent += 1; s.seq += 1;
    return { state: s, next: { kind: "ask", planIndex: s.cursor, isFollowUp: true, difficulty: s.difficulty, difficultyChanged } };
  }

  if (timeUp) return end("time_up");
  if (s.cursor + 1 >= plan.items.length) return end("plan_complete");

  s.cursor += 1; s.followUpsOnCurrent = 0; s.seq += 1;
  return { state: s, next: { kind: "ask", planIndex: s.cursor, isFollowUp: false, difficulty: s.difficulty, difficultyChanged } };
}

export function endByUser(state: EngineState): EngineState {
  return { ...state, done: true, endReason: "user_ended" };
}

/** Progress for the UI: main questions only, so follow-ups don't make the bar jump backwards. */
export function progress(state: EngineState, plan: InterviewPlan): { current: number; total: number } {
  return { current: Math.min(state.cursor + 1, plan.items.length), total: plan.items.length };
}
