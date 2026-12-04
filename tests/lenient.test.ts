import { test } from "node:test"; import assert from "node:assert/strict";
import { InterviewPlan, TurnResult, Report } from "../src/lib/schemas";
test("lenient plan", () => {
  const p = InterviewPlan.parse({ opening_line: "Hi", first_question: "x".repeat(3000), items: [
    { competency: "Sales", category: "Role-specific", rubric: "Functional", intent: "y".repeat(900), source: "Job Description", question: "q" },
    { competency: "Fit", category: "full", rubric: "STAR", intent: "i", source: "weird", question: 42 }] });
  assert.equal(p.items[0].category, "functional"); assert.equal(p.items[0].rubric, "technical"); assert.equal(p.items[0].source, "jd");
  assert.equal(p.items[1].category, "behavioral"); assert.equal(p.items[1].rubric, "behavioral"); assert.equal(p.items[1].question, "42");
  assert.equal(p.first_question.length, 1200);
});
test("lenient turn + report", () => {
  const t = TurnResult.parse({ evaluation: { criteria: [{ criterion: "situation", score: "1.5", max: "2" }], flags: ["Vague", "made_up"] }, decision: "Follow-up", next_question: "Why?" });
  assert.equal(t.decision, "follow_up"); assert.equal(t.evaluation.criteria[0].score, 1.5); assert.deepEqual(t.evaluation.flags, ["vague"]);
  const r = Report.parse({ readiness: "Almost Ready", summary: "s", roadmap: [{ priority: "1", title: "t" }] });
  assert.equal(r.readiness, "almost_ready"); assert.equal(r.roadmap[0].priority, 1);
});
