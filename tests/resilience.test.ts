import { test } from "node:test";
import assert from "node:assert/strict";
import { OpenAICompatibleProvider } from "../src/lib/ai/adapters";
import { InterviewAI } from "../src/lib/ai/tasks";
import { InterviewConfig, InterviewPlan } from "../src/lib/schemas";
import { InterviewService, structuredPlan } from "../src/lib/interview/service";
import { MemoryRepo, ScriptedLLM } from "./helpers";

const ok = (content: string) => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
const req = { system: "s", user: "u", json: true, maxTokens: 100, temperature: 0, tier: "smart" as const };

test("adapter falls back to the small model when the big one is too large or gone", async () => {
  const seen: string[] = [];
  const orig = globalThis.fetch;
  globalThis.fetch = (async (_u: string, init: RequestInit) => {
    const m = JSON.parse(String(init.body)).model; seen.push(m);
    return m === "big" ? new Response("too large", { status: 413 }) : ok("{}");
  }) as typeof fetch;
  try {
    const p = new OpenAICompatibleProvider("groq", { baseUrl: "http://x", models: { fast: "small", smart: "big" } });
    assert.equal(await p.complete(req), "{}");
    assert.deepEqual(seen, ["big", "small"]);
  } finally { globalThis.fetch = orig; }
});

test("adapter waits and retries once on a rate limit", async () => {
  let n = 0; const orig = globalThis.fetch;
  globalThis.fetch = (async () => (++n === 1 ? new Response("slow down", { status: 429, headers: { "retry-after": "0" } }) : ok("{}"))) as typeof fetch;
  try {
    const p = new OpenAICompatibleProvider("groq", { baseUrl: "http://x", models: { fast: "m", smart: "m" } });
    assert.equal(await p.complete({ ...req, tier: "fast" }), "{}");
    assert.equal(n, 2);
  } finally { globalThis.fetch = orig; }
});

test("interview still starts with a JD-based plan when AI planning fails", async () => {
  const llm = new ScriptedLLM(() => { throw new Error("AI down"); });
  const repo = new MemoryRepo();
  repo.apps.set("a", {
    user_id: "u", id: "a", kind: "company", company_name: "LIXIL", job_title: "Area Sales Manager", industry: null, experience_level: "fresher",
    background: null, focus_areas: [], round_info: null, match_report: null, company_profile: null, candidate: null,
    role_profile: { title: "ASM", seniority: "", responsibilities: ["Grow dealer network"], mandatory_qualifications: [], preferred_qualifications: [],
      technical_competencies: [], functional_competencies: ["Dealer management", "Sales forecasting"], behavioral_competencies: ["Negotiation"],
      industry_knowledge: [], tools: [], leadership_expectations: [], kpis: [], keywords: [], interview_themes: [] },
  });
  const svc = new InterviewService(repo, new InterviewAI(llm), { interviewsPerDay: 5, turnsPerMinute: 10 });
  const s = await svc.start("u", "a", { question_count: 5 });
  assert.match(s.question, /Area Sales Manager at LIXIL/);
  const plan = repo.sessions.get(s.sessionId)!.plan as InterviewPlan;
  assert.equal(plan.items.length, 5);
  assert.ok(plan.items.some((i) => i.competency === "Dealer management"));
});

test("structured plan respects a single interview type", () => {
  const p = structuredPlan({ job_title: "Analyst", company_name: null, role_profile: null, candidate: null } as never, InterviewConfig.parse({ interview_type: "behavioral", question_count: 3 }), []);
  assert.equal(p.items.length, 3);
  assert.ok(p.items.every((i) => i.category === "behavioral" && i.rubric === "behavioral"));
});
