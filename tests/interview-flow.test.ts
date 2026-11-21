/** End-to-end interview flow through InterviewService with an in-memory repo and scripted model. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { InterviewAI } from "../src/lib/ai/tasks";
import { InterviewService, LimitError, NotFoundError } from "../src/lib/interview/service";
import { MemoryRepo, ScriptedLLM } from "./helpers";

const behavioralScores = (s: number) => [
  { criterion: "situation", score: s >= 7 ? 2 : 1, max: 2, note: "" },
  { criterion: "task", score: s >= 7 ? 2 : 1, max: 2, note: "" },
  { criterion: "actions", score: s >= 7 ? 3 : 1, max: 3, note: "" },
  { criterion: "result", score: s >= 7 ? 2 : 0, max: 2, note: "" },
  { criterion: "reflection", score: s >= 7 ? 1 : 0, max: 1, note: "" },
];

function setup() {
  const llm = new ScriptedLLM((req) => {
    if (req.system.includes("designing a structured, personalised interview plan")) {
      return JSON.stringify({
        opening_line: "Hello, thanks for joining.",
        first_question: "Tell me about a time you led a team through a difficult situation.",
        items: [
          { competency: "Leadership", category: "behavioral", rubric: "behavioral", intent: "Leadership under pressure", source: "resume", question: "Tell me about a time you led a team." },
          { competency: "Operations KPIs", category: "functional", rubric: "technical", intent: "Knows delivery KPIs from JD", source: "jd", question: "Which KPIs would you track for last-mile delivery?" },
          { competency: "Motivation", category: "hr", rubric: "communication", intent: "Why this company", source: "company", question: "Why do you want to work here?" },
        ],
      });
    }
    if (req.system.includes("STEP 1 — Evaluate")) {
      const vague = req.user.split("Question asked:")[1].includes("divided the responsibilities");
      const isBehav = req.system.includes("Behavioural (STAR)");
      return JSON.stringify({
        evaluation: {
          criteria: isBehav ? behavioralScores(vague ? 3 : 9) : [{ criterion: "accuracy", score: 2, max: 3 }, { criterion: "depth", score: 1, max: 2 }, { criterion: "clarity", score: 2, max: 2 }],
          flags: vague ? ["vague", "no_metrics", "low_ownership"] : [], did_well: ["Relevant example"], missing: vague ? ["How tasks were delegated"] : [], evidence_quote: "divided the responsibilities",
        },
        decision: vague ? "follow_up" : "next",
        next_question: vague ? "How did you decide which responsibilities to delegate, and how did you handle a team member who wasn't delivering?" : "Which KPIs would you track for a dark store?",
        brief_feedback: "Add metrics.",
      });
    }
    if (req.system.includes("feedback report")) {
      return JSON.stringify({ readiness: "ready", summary: "Solid start.", strengths: ["Ownership"], weaknesses: ["Metrics"], per_question: [], roadmap: [{ priority: 2, title: "Practise STAR", why: "Answers lacked results", actions: ["Write 3 STAR stories"] }, { priority: 1, title: "Revise ops KPIs", why: "JD focus", actions: ["Learn OTIF, CPO"] }] });
    }
    throw new Error("unexpected prompt");
  });
  const repo = new MemoryRepo();
  repo.apps.set("app1", {
    user_id: "userA", id: "app1", kind: "company", company_name: "Swiggy", job_title: "Operations Manager", industry: "Quick commerce",
    experience_level: "fresher", background: null, focus_areas: [], round_info: null, role_profile: null, match_report: null, company_profile: null, candidate: null,
  });
  return { llm, repo, svc: new InterviewService(repo, new InterviewAI(llm), { interviewsPerDay: 2, turnsPerMinute: 100 }) };
}

test("full adaptive interview: follow-up on vague answer, skip, completion, report with code-computed scores", async () => {
  const { svc, repo, llm } = setup();
  const start = await svc.start("userA", "app1", { question_count: 3 });
  assert.match(start.question, /led a team/);
  assert.deepEqual(start.progress, { current: 1, total: 3 });

  const r1 = await svc.answer("userA", start.sessionId, { answer: "I was organizing a college event. We had limited time, so I divided the responsibilities among team members.", skipped: false });
  assert.equal(r1.ended, false);
  if (!r1.ended) { assert.equal(r1.isFollowUp, true); assert.match(r1.question, /delegate/); assert.equal(r1.progress.current, 1); }

  const r2 = await svc.answer("userA", start.sessionId, { answer: "I mapped skills to tasks, set daily check-ins, and when one volunteer missed deadlines I paired them with a lead. We finished 2 days early and attendance rose 30%. Next time I'd set clearer owners up front.", skipped: false });
  if (!r2.ended) { assert.equal(r2.isFollowUp, false); assert.equal(r2.competency, "Operations KPIs"); assert.equal(r2.progress.current, 2); }

  const r3 = await svc.answer("userA", start.sessionId, { answer: "", skipped: true });
  if (!r3.ended) assert.equal(r3.question, "Why do you want to work here?"); // skip → plan draft wording, no AI call

  const r4 = await svc.answer("userA", start.sessionId, { answer: "I admire how Swiggy runs dark stores at scale.", skipped: false });
  assert.equal(r4.ended, true);

  const report = await svc.finish("userA", start.sessionId);
  assert.ok(report);
  // Leadership avg (3+10)/2=6.5, KPIs skipped=0, Motivation: accuracy/depth ignored for comm rubric, clarity 2 → 2 ⇒ mean 2.83 → 28
  assert.deepEqual(report!.competency_scores.map((c) => [c.competency, c.score]), [["Leadership", 6.5], ["Operations KPIs", 0], ["Motivation", 2]]);
  assert.equal(report!.overall_score, 28);
  assert.equal(report!.readiness, "not_ready"); // model said "ready" — code overrides
  assert.equal((report!.roadmap.items[0] as { title: string }).title, "Revise ops KPIs");
  assert.equal(repo.comp.length, 3);
  assert.equal(repo.sessions.get(start.sessionId)!.status, "completed");
  // calls: plan + 3 evaluated turns + report = 5 (the skip cost nothing)
  assert.equal(llm.calls.length, 5);
  // prompt-size discipline: no turn prompt exceeds ~12k chars
  assert.ok(llm.calls.every((c) => c.system.length + c.user.length < 12000));
});

test("users cannot touch each other's interviews", async () => {
  const { svc } = setup();
  const s = await svc.start("userA", "app1", { question_count: 3 });
  await assert.rejects(svc.answer("userB", s.sessionId, { answer: "x", skipped: false }), NotFoundError);
  await assert.rejects(svc.start("userB", "app1", {}), NotFoundError);
});

test("daily interview cap protects the free quota", async () => {
  const { svc } = setup();
  await svc.start("userA", "app1", { question_count: 3 });
  await svc.start("userA", "app1", { question_count: 3 });
  await assert.rejects(svc.start("userA", "app1", { question_count: 3 }), LimitError);
});

test("ending early then finishing with no answers marks the session abandoned", async () => {
  const { svc, repo } = setup();
  const s = await svc.start("userA", "app1", { question_count: 3 });
  await svc.end("userA", s.sessionId);
  assert.equal(await svc.finish("userA", s.sessionId), null);
  assert.equal(repo.sessions.get(s.sessionId)!.status, "abandoned");
});
