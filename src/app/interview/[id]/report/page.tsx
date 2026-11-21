import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, LinkButton, ScoreBar, SectionTitle } from "@/components/ui";
import { READINESS_LABEL } from "@/lib/labels";
import { RUBRICS } from "@/lib/interview/rubrics";
import type { RubricId } from "@/lib/schemas";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "Interview report" };

interface PerQ { seq: number; why_it_matters: string; suggested_structure: string[]; stronger_answer_example: string; concepts_to_revise: string[] }
interface Eval { did_well: string[]; missing: string[]; flags: string[]; scored: { total: number; criteria: { id: string; label: string; score: number; max: number; note: string }[] } }

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await supabaseServer();
  const [{ data: report }, { data: session }, { data: turns }] = await Promise.all([
    db.from("reports").select("*").eq("session_id", id).maybeSingle(),
    db.from("interview_sessions").select("application_id, application:applications(job_title, company_name)").eq("id", id).maybeSingle(),
    db.from("interview_turns").select("seq, question, answer, skipped, score, evaluation, competency, rubric, is_follow_up").eq("session_id", id).order("seq"),
  ]);
  if (!report || !session) notFound();
  const app = session.application as unknown as { job_title: string; company_name: string | null };
  const comps = report.competency_scores as { competency: string; score: number }[];
  const roadmap = (report.roadmap as { items: { priority: number; title: string; why: string; actions: string[] }[]; per_question: PerQ[] });
  const perQ = new Map(roadmap.per_question.map((q) => [q.seq, q]));
  const answered = (turns ?? []).filter((t) => t.answer || t.skipped);

  return (
    <div className="space-y-8">
      <header>
        <Link href={`/applications/${session.application_id}`} className="text-sm text-ink-soft hover:text-ink">← {app.job_title}{app.company_name ? ` · ${app.company_name}` : ""}</Link>
        <div className="mt-3 flex flex-wrap items-end gap-6">
          <p className="display text-6xl text-ink tabular-nums">{Math.round(Number(report.overall_score))}<span className="text-2xl text-ink-faint">/100</span></p>
          <div className="pb-2"><Badge tone={Number(report.overall_score) >= 65 ? "accent" : Number(report.overall_score) >= 45 ? "warn" : "bad"}>{READINESS_LABEL[report.readiness]}</Badge></div>
        </div>
        <p className="mt-4 max-w-3xl leading-relaxed text-ink">{report.summary}</p>
        <p className="mt-2 text-xs text-ink-faint">Scores are averaged per competency from rubric points on each answer. Skipped questions count as 0.</p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <SectionTitle>Competency scorecard</SectionTitle>
          <div className="space-y-4">{comps.map((c) => <ScoreBar key={c.competency} label={c.competency} score={c.score} />)}</div>
        </Card>
        <Card>
          <SectionTitle>Strengths and gaps</SectionTitle>
          <h3 className="text-sm font-semibold text-good">What went well</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-soft">{(report.strengths as string[]).map((s) => <li key={s}>{s}</li>)}</ul>
          <h3 className="mt-5 text-sm font-semibold text-bad">What to work on</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-soft">{(report.weaknesses as string[]).map((s) => <li key={s}>{s}</li>)}</ul>
        </Card>
      </div>

      <Card>
        <SectionTitle hint="Ordered by impact on your interview for this job.">Your preparation plan</SectionTitle>
        <ol className="space-y-5">
          {roadmap.items.map((r, i) => (
            <li key={i} className="flex gap-4">
              <span className="display text-2xl text-accent">{i + 1}</span>
              <div><p className="font-medium">{r.title}</p><p className="text-sm text-ink-soft">{r.why}</p>
                <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm">{r.actions.map((a) => <li key={a}>{a}</li>)}</ul></div>
            </li>
          ))}
        </ol>
        <div className="mt-6 flex flex-wrap gap-3 border-t border-line pt-5">
          <LinkButton href={`/applications/${session.application_id}`}>Practise again (focuses on weak areas)</LinkButton>
        </div>
      </Card>

      <section>
        <SectionTitle>Question by question</SectionTitle>
        <div className="space-y-4">
          {answered.map((t) => {
            const ev = t.evaluation as Eval | null; const q = perQ.get(t.seq);
            return (
              <details key={t.seq} className="group rounded-[var(--radius-card)] border border-line bg-surface p-5 open:pb-6">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4">
                  <span><span className="text-xs uppercase tracking-wide text-ink-faint">{t.is_follow_up ? "Follow-up · " : ""}{t.competency}</span><span className="mt-1 block font-medium text-ink">{t.question}</span></span>
                  <span className="shrink-0 tabular-nums text-ink-soft">{t.skipped ? "Skipped" : `${Number(t.score)}/10`}</span>
                </summary>
                <div className="mt-4 space-y-4 text-sm">
                  <blockquote className="whitespace-pre-wrap border-l-2 border-line-strong pl-4 text-ink-soft">{t.answer ?? "(No answer)"}</blockquote>
                  {ev && (
                    <div className="grid gap-4 md:grid-cols-2">
                      <div><h4 className="font-semibold">{RUBRICS[t.rubric as RubricId]?.label} rubric</h4>
                        <ul className="mt-2 space-y-1">{ev.scored.criteria.map((c) => <li key={c.id} className="flex justify-between gap-3"><span title={c.note}>{c.label}</span><span className="tabular-nums text-ink-soft">{c.score}/{c.max}</span></li>)}</ul></div>
                      <div>
                        {ev.did_well.length > 0 && <><h4 className="font-semibold text-good">Did well</h4><ul className="mt-1 list-disc pl-5 text-ink-soft">{ev.did_well.map((x) => <li key={x}>{x}</li>)}</ul></>}
                        {ev.missing.length > 0 && <><h4 className="mt-3 font-semibold text-bad">Missing</h4><ul className="mt-1 list-disc pl-5 text-ink-soft">{ev.missing.map((x) => <li key={x}>{x}</li>)}</ul></>}
                      </div>
                    </div>
                  )}
                  {q && (
                    <div className="space-y-3 rounded-lg bg-paper p-4">
                      {q.why_it_matters && <p><strong>Why it matters:</strong> {q.why_it_matters}</p>}
                      {q.suggested_structure.length > 0 && <div><strong>A strong structure:</strong><ol className="mt-1 list-decimal pl-5">{q.suggested_structure.map((s) => <li key={s}>{s}</li>)}</ol></div>}
                      <div><strong>Example of a stronger answer</strong> <span className="text-ink-faint">(illustrative — use your own facts)</span><p className="mt-1 whitespace-pre-wrap text-ink-soft">{q.stronger_answer_example}</p></div>
                      {q.concepts_to_revise.length > 0 && <p><strong>Revise:</strong> {q.concepts_to_revise.join(" · ")}</p>}
                    </div>
                  )}
                </div>
              </details>
            );
          })}
        </div>
      </section>
    </div>
  );
}
