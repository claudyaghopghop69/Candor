/**
 * One template per task. Each returns {system, user}. Inputs are compact structured
 * summaries wherever possible — the full resume is sent only to resume analysis.
 */
import type { CandidateProfile, CompanyProfile, InterviewConfig, InterviewPlan, PlanItem, RoleProfile } from "../schemas";
import { rubricForPrompt } from "../interview/rubrics";
import { DATA_RULES, EXPERIENCE_HINT, HONESTY_RULES, STYLE_GUIDE, fence } from "./shared";

export interface Prompt { system: string; user: string }
const j = (v: unknown) => JSON.stringify(v);

// ───────── 1. Resume analysis ─────────
export function resumeAnalysisPrompt(resumeText: string): Prompt {
  return {
    system: `You extract a structured Candidate Profile from a resume for interview preparation.
${DATA_RULES}
${HONESTY_RULES}
- Extract only what is written. Use null/empty values when something is absent.
- "vulnerabilities" are things an interviewer will probe: skills listed without evidence, projects that may be questioned in depth, achievements lacking metrics, career transitions, date gaps, certifications whose practical use may be tested, inconsistencies. Phrase them neutrally — never accuse the candidate of dishonesty. Each gets a "suggested_probe" question that verifies understanding.`,
    user: `Return JSON with keys: name, headline, education[{institution,degree,period,details}], experience[{organization,title,period,type(job|internship|project|volunteer|other),highlights[]}], projects[{name,summary,skills[]}], certifications[], technical_skills[], functional_skills[], achievements[], leadership[], extracurriculars[], industries[], quantified_achievements[], career_progression, vulnerabilities[{kind(skill_to_verify|project_depth|missing_metrics|career_transition|gap|certification_application|inconsistency),detail,suggested_probe}].

${fence("resume", resumeText, 24000)}`,
  };
}

// ───────── 2. JD analysis ─────────
export function jdAnalysisPrompt(jdText: string, jobTitle: string): Prompt {
  return {
    system: `You turn a job description into a structured Role Profile for interview preparation.
${DATA_RULES}
${HONESTY_RULES}
- Separate mandatory from preferred qualifications exactly as the JD states. If unclear, put it under preferred.
- interview_themes: the 5–10 topics an interviewer for this role is most likely to assess, derived from the JD.`,
    user: `Job title given by the candidate: ${j(jobTitle.slice(0, 120))}
Return JSON with keys: title, seniority, responsibilities[], mandatory_qualifications[], preferred_qualifications[], technical_competencies[], functional_competencies[], behavioral_competencies[], industry_knowledge[], tools[], leadership_expectations[], kpis[], keywords[], interview_themes[].

${fence("job_description", jdText, 16000)}`,
  };
}

// ───────── 3. Company context summarisation ─────────
export function companyContextPrompt(company: string, jobTitle: string, notes: string | null, sources: { url: string; text: string }[]): Prompt {
  return {
    system: `You prepare company context for a mock interview.
${DATA_RULES}
${HONESTY_RULES}
- A fact may be "verified" only if it is stated in one of the supplied sources; set source_url to that source.
- Without sources, use "general_knowledge" only for widely known, stable facts (industry, broad business model, well-known competitors) and keep them general. If unsure, leave it out.
- interview_topics: business topics relevant to THIS role at THIS company (e.g. for operations at a delivery company: last-mile delivery, unit economics, fleet utilisation).`,
    user: `Company: ${j(company.slice(0, 120))}. Role: ${j(jobTitle.slice(0, 120))}.
Return JSON: {"facts":[{"topic","fact","provenance","source_url"}],"interview_topics":[]}
${notes ? fence("candidate_company_notes", notes, 6000) : "No candidate notes."}
${sources.length ? sources.map((s) => fence(`source url=${s.url}`, s.text, 4000)).join("\n") : "No web sources supplied — do not mark anything as verified."}`,
  };
}

// ───────── 4. Candidate–JD matching ─────────
export function matchPrompt(candidate: CandidateProfile | null, role: RoleProfile, experience: string): Prompt {
  return {
    system: `You compare a Candidate Profile against a Role Profile and explain the fit honestly and constructively.
${DATA_RULES}
- Cite evidence from the candidate profile for every strong or partial match.
- "missing" lists requirements with no evidence, each with a concrete way to prepare before the interview.
- If there is no resume, base the analysis on the stated experience level and say so in fit_summary.`,
    user: `Candidate experience level: ${EXPERIENCE_HINT[experience] ?? experience}
Candidate profile:
${candidate ? fence("candidate_profile_json", j(candidate), 12000) : "none provided"}
Role profile:
${fence("role_profile_json", j(role), 8000)}
Return JSON: fit_summary, strong_matches[{requirement,evidence}], partial_matches[{requirement,evidence,gap}], missing[{requirement,how_to_prepare}], transferable_skills[], concerns[], likely_competencies[], prep_areas[].`,
  };
}

// ───────── 5. Interview planning ─────────
export interface PlanContext {
  jobTitle: string; company: string | null; industry: string | null; experience: string;
  background: string | null; focusAreas: string[]; roundInfo: string | null;
  candidate: CandidateProfile | null; role: RoleProfile | null; companyProfile: CompanyProfile | null;
  pastWeaknesses: string[]; config: InterviewConfig;
}

export function planPrompt(c: PlanContext): Prompt {
  const mix = c.config.interview_type === "full"
    ? "Combine categories into a realistic full interview (e.g. opener → resume deep dive → functional/technical → behavioural → case or hiring-manager → closing), chosen for this role, company and experience level."
    : `All items must have category "${c.config.interview_type}" (use the closest rubric).`;
  return {
    system: `You are an expert interviewer designing a structured, personalised interview plan.
${DATA_RULES}
${HONESTY_RULES}
Rules:
- Exactly ${c.config.question_count} items. Each has draft "question" wording, assesses one competency and states its intent: what it should find out and which resume line, JD requirement, company topic or past weakness it comes from ("source").
- NOT generic: at least half the items must trace to the resume, JD or company context when those are provided. Probe listed vulnerabilities where relevant.
- Rubric mapping: behavioural/hr/hiring_manager stories → "behavioral"; technical/functional knowledge → "technical"; case → "case"; motivation / "why us" / tell-me-about-yourself → "communication".
- ${mix}
- Prioritise past weaknesses when provided.
- opening_line: a short realistic greeting in the interviewer style. first_question: the full wording of item 1 at ${c.config.difficulty} difficulty.
Interviewer style: ${STYLE_GUIDE[c.config.style]}`,
    user: `Target: ${j(c.jobTitle)}${c.company ? ` at ${j(c.company)}` : ""}${c.industry ? `, industry ${j(c.industry)}` : ""}.
Candidate: ${EXPERIENCE_HINT[c.experience] ?? c.experience}.
Difficulty: ${c.config.difficulty}. Focus areas: ${j(c.focusAreas)}. Past weaknesses: ${j(c.pastWeaknesses)}.
${c.background ? fence("candidate_background", c.background, 2000) : ""}
${c.roundInfo ? fence("round_info", c.roundInfo, 2000) : ""}
Candidate profile:
${c.candidate ? fence("candidate_profile_json", j(c.candidate), 12000) : "none"}
Role profile:
${c.role ? fence("role_profile_json", j(c.role), 8000) : "none — infer typical expectations for the title and label them as general"}
Company context:
${c.companyProfile ? fence("company_profile_json", j(c.companyProfile), 6000) : "none"}
Return JSON: {"opening_line": string, "items":[{"competency","category","rubric","intent","source","question"}], "first_question": string}`,
  };
}

// ───────── 6–8. Turn: evaluate answer + adaptive follow-up + next question (one call) ─────────
export interface TurnContext {
  config: InterviewConfig;
  jobTitle: string; company: string | null; experience: string;
  candidateSummary: string;            // compact, built once per session
  currentItem: PlanItem; currentQuestion: string; isFollowUp: boolean;
  answer: string;
  recent: { q: string; a: string }[];  // last 2 turns only
  nextItem: PlanItem | null;           // what to ask if moving on
  nextDifficulty: string;
  canFollowUp: boolean;
}

export function turnPrompt(t: TurnContext): Prompt {
  const caseBlock = t.currentItem.rubric === "case"
    ? `CASE MODE: Treat this as an ongoing case. Score what has been shown so far. If the candidate asked clarifying questions, answer them briefly with realistic, clearly hypothetical data in next_question, then ask them to continue. Give full "calculations" marks if no maths has been required yet.`
    : "";
  return {
    system: `You are a realistic ${t.company ? `${t.company} ` : ""}interviewer for ${t.jobTitle}. Candidate: ${EXPERIENCE_HINT[t.experience] ?? t.experience}.
Interviewer style: ${STYLE_GUIDE[t.config.style]}
${DATA_RULES}
${HONESTY_RULES}

STEP 1 — Evaluate the answer against this rubric. Score every criterion id listed; be strict and evidence-based; a short or generic answer scores low.
${rubricForPrompt(t.currentItem.rubric)}
Flag issues from: vague, unsupported_claim, no_metrics, low_ownership, missing_reasoning, incorrect_concept, weak_example, too_theoretical, contradiction, evasive, off_topic, strong.
evidence_quote: a short phrase copied from the answer that justifies your scores.
${caseBlock}

STEP 2 — Decide: "follow_up" if an important part is missing, vague or unverified and probing would reveal real understanding${t.canFollowUp ? "" : " (follow-ups are NOT available now — choose \"next\")"}; otherwise "next".

STEP 3 — Write next_question:
- If follow_up: one focused question that builds on something specific the candidate just said (quote or reference it). Don't repeat the original question.
- If next: ${t.nextItem ? `a question assessing "${t.nextItem.competency}" (${t.nextItem.category}) with intent: ${t.nextItem.intent}. Draft wording: ${j(t.nextItem.question)} — adapt it to what you've learned about the candidate. Difficulty: ${t.nextDifficulty}. Optionally a one-line natural transition.` : `a brief, polite closing line (the interview is ending).`}
- One question at a time. Never reveal scores or rubric in next_question.
brief_feedback: two sentences of constructive feedback on this answer (may be shown to the candidate).`,
    user: `Interview so far (most recent last):
${t.recent.map((r, i) => `Q${i + 1}: ${r.q}\n${fence("candidate_answer", r.a, 1200)}`).join("\n") || "(this is the first answer)"}

${fence("candidate_summary", t.candidateSummary, 1000)}
Current competency: ${t.currentItem.competency}. Intent: ${t.currentItem.intent}.${t.isFollowUp ? " (This was a follow-up question.)" : ""}
Question asked: ${j(t.currentQuestion)}
${fence("candidate_answer", t.answer, 6000)}

Return JSON: {"evaluation":{"criteria":[{"criterion","score","max","note"}],"flags":[],"did_well":[],"missing":[],"evidence_quote":""},"decision":"follow_up|next","follow_up_reason":"","next_question":"","brief_feedback":""}`,
  };
}

// ───────── 9–10. Summary + preparation roadmap ─────────
export function reportPrompt(args: {
  jobTitle: string; company: string | null; overallScore: number;
  competencies: { competency: string; score: number }[];
  turns: { seq: number; question: string; answer: string; score: number | null; skipped: boolean; missing: string[]; flags: string[] }[];
  role: RoleProfile | null; prepAreas: string[];
}): Prompt {
  return {
    system: `You write a candid, constructive interview feedback report.
${DATA_RULES}
${HONESTY_RULES}
- Scores are already computed; do not change them. Explain them.
- per_question: for every seq, give why_it_matters, a suggested_structure (steps), a stronger_answer_example written in the candidate's situation (realistic, not exaggerated, and clearly an example), and concepts_to_revise.
- roadmap: 3–6 priorities ordered by impact, based on the weakest competencies AND the job's requirements. Concrete actions, not platitudes.`,
    user: `Role: ${j(args.jobTitle)}${args.company ? ` at ${j(args.company)}` : ""}. Overall: ${args.overallScore}/100.
Competency scores (0–10): ${j(args.competencies)}
Role requirements: ${args.role ? j({ must: args.role.mandatory_qualifications, competencies: [...args.role.functional_competencies, ...args.role.technical_competencies], kpis: args.role.kpis }) : "general"}
Pre-interview prep areas: ${j(args.prepAreas)}
Turns:
${args.turns.map((t) => `#${t.seq} [score ${t.skipped ? "skipped" : t.score}] flags=${j(t.flags)} missing=${j(t.missing)}\nQ: ${t.question}\n${fence("candidate_answer", t.answer || "(skipped)", 1500)}`).join("\n")}
Return JSON: {"readiness":"not_ready|needs_work|almost_ready|ready","summary","strengths":[],"weaknesses":[],"per_question":[{"seq","why_it_matters","suggested_structure":[],"stronger_answer_example","concepts_to_revise":[]}],"roadmap":[{"priority","title","why","actions":[]}]}`,
  };
}

/** Compact candidate summary used in every turn (instead of the full resume). */
export function summarizeCandidate(p: CandidateProfile | null, background: string | null): string {
  if (!p) return background ? `Self-described background: ${background.slice(0, 400)}` : "No resume provided.";
  const exp = p.experience.slice(0, 4).map((e) => `${e.title} @ ${e.organization}`).join("; ");
  const proj = p.projects.slice(0, 3).map((x) => x.name).join("; ");
  return [p.headline, exp && `Experience: ${exp}`, proj && `Projects: ${proj}`, p.technical_skills.length && `Skills: ${p.technical_skills.slice(0, 12).join(", ")}`]
    .filter(Boolean).join(". ").slice(0, 900);
}

export type { InterviewPlan };
