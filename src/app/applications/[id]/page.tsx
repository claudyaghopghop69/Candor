import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfigForm } from "@/components/ConfigForm";
import { StatusSelect } from "@/components/StatusSelect";
import { Badge, Card, Notice, SectionTitle } from "@/components/ui";
import { EXPERIENCE_LABEL, PROVENANCE_LABEL, TYPE_LABEL } from "@/lib/labels";
import type { CompanyProfile, MatchReport, RoleProfile } from "@/lib/schemas";
import { supabaseServer } from "@/lib/supabase/server";

export default async function ApplicationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ warn?: string }> }) {
  const { id } = await params; const { warn } = await searchParams;
  const db = await supabaseServer();
  const { data: app } = await db.from("applications").select("*, resume:resumes(label)").eq("id", id).maybeSingle();
  if (!app) notFound();
  const [{ data: sessions }, { data: scores }] = await Promise.all([
    db.from("interview_sessions").select("id, interview_type, status, overall_score, started_at").eq("application_id", id).order("started_at", { ascending: false }),
    db.from("competency_scores").select("competency, score, created_at").eq("application_id", id).order("created_at", { ascending: false }),
  ]);
  const match = app.match_report as MatchReport | null;
  const role = app.role_profile as RoleProfile | null;
  const company = app.company_profile as CompanyProfile | null;

  // latest vs previous per competency, for this application only
  const byComp = new Map<string, number[]>();
  for (const s of scores ?? []) byComp.set(s.competency, [...(byComp.get(s.competency) ?? []), Number(s.score)]);
  const weak = [...byComp.entries()].filter(([, v]) => v[0] < 6).map(([c]) => c);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/dashboard" className="text-sm text-ink-soft hover:text-ink">← Dashboard</Link>
          <h1 className="mt-2 text-3xl">{app.job_title}{app.company_name && <span className="text-ink-soft"> at {app.company_name}</span>}</h1>
          <p className="mt-1 text-sm text-ink-faint">{EXPERIENCE_LABEL[app.experience_level]} · Resume: {(app.resume as { label: string } | null)?.label ?? "none"}</p>
        </div>
        {app.kind === "company" && <StatusSelect id={app.id} status={app.status} />}
      </header>
      {warn && <Notice>{warn}</Notice>}

      <Card>
        <SectionTitle hint="Defaults work well. The interview is built from your resume, this job, and any weak areas from earlier attempts.">Start a mock interview</SectionTitle>
        <ConfigForm applicationId={app.id} focus={weak.length ? weak.slice(0, 4).join(", ") : undefined} />
      </Card>

      {match && (
        <Card>
          <SectionTitle hint="How your resume lines up with this job. Prepare the gaps before your interview.">Resume–job match</SectionTitle>
          <p className="leading-relaxed text-ink">{match.fit_summary}</p>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            <MatchList title="Strong matches" tone="accent" items={match.strong_matches.map((m) => ({ h: m.requirement, d: m.evidence }))} />
            <MatchList title="Partial matches" tone="warn" items={match.partial_matches.map((m) => ({ h: m.requirement, d: `Gap: ${m.gap}` }))} />
            <MatchList title="Missing" tone="bad" items={match.missing.map((m) => ({ h: m.requirement, d: m.how_to_prepare }))} />
          </div>
          {(match.concerns.length > 0 || match.likely_competencies.length > 0) && (
            <div className="mt-6 grid gap-6 border-t border-line pt-5 md:grid-cols-2">
              {match.likely_competencies.length > 0 && <div><h3 className="text-sm font-semibold">Likely to be assessed</h3><div className="mt-2 flex flex-wrap gap-2">{match.likely_competencies.map((c) => <Badge key={c}>{c}</Badge>)}</div></div>}
              {match.concerns.length > 0 && <div><h3 className="text-sm font-semibold">Questions an interviewer may raise</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-soft">{match.concerns.map((c) => <li key={c}>{c}</li>)}</ul></div>}
            </div>
          )}
        </Card>
      )}

      {role && (
        <Card>
          <SectionTitle>What this role needs</SectionTitle>
          <div className="grid gap-6 text-sm md:grid-cols-2">
            <Bullets title="Must have" items={role.mandatory_qualifications} />
            <Bullets title="Key responsibilities" items={role.responsibilities.slice(0, 8)} />
            <Bullets title="Likely interview themes" items={role.interview_themes} />
            <Bullets title="KPIs & tools" items={[...role.kpis, ...role.tools].slice(0, 10)} />
          </div>
        </Card>
      )}

      {company && company.facts.length > 0 && (
        <Card>
          <SectionTitle hint="Each point is labelled. Verify anything important on the company's own website before your interview.">Company context</SectionTitle>
          <ul className="space-y-3 text-sm">
            {company.facts.map((f, i) => (
              <li key={i} className="flex flex-wrap items-start gap-2">
                <Badge tone={f.provenance === "verified" ? "accent" : f.provenance === "user_provided" ? "neutral" : "warn"}>{PROVENANCE_LABEL[f.provenance]}</Badge>
                <span className="text-ink"><strong className="font-medium">{f.topic}:</strong> {f.fact}{f.source_url && <> (<a className="underline" href={f.source_url} rel="noopener noreferrer nofollow" target="_blank">source</a>)</>}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <SectionTitle>Interview history</SectionTitle>
        {!sessions?.length ? <p className="text-sm text-ink-soft">No interviews yet for this application.</p> : (
          <ul className="divide-y divide-line text-sm">
            {sessions.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-3">
                <Link className="text-ink hover:underline" href={s.status === "completed" ? `/interview/${s.id}/report` : `/interview/${s.id}`}>
                  {TYPE_LABEL[s.interview_type]} · {new Date(s.started_at).toLocaleDateString()}
                </Link>
                <span className="text-ink-soft">{s.status === "completed" ? `${Math.round(Number(s.overall_score))}/100` : s.status === "in_progress" ? "In progress" : "Ended early"}</span>
              </li>
            ))}
          </ul>
        )}
        {byComp.size > 0 && (
          <div className="mt-5 border-t border-line pt-5">
            <h3 className="text-sm font-semibold">Progress by competency</h3>
            <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              {[...byComp.entries()].map(([c, v]) => (
                <li key={c} className="flex justify-between"><span>{c}</span>
                  <span className="tabular-nums text-ink-soft">{v.length > 1 && <>{v[1]} → </>}{v[0]}/10{v.length > 1 && <span className={v[0] - v[1] >= 0 ? "ml-2 text-good" : "ml-2 text-bad"}>{v[0] - v[1] >= 0 ? "+" : ""}{(v[0] - v[1]).toFixed(1)}</span>}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>
    </div>
  );
}

function MatchList({ title, items, tone }: { title: string; items: { h: string; d: string }[]; tone: "accent" | "warn" | "bad" }) {
  return (
    <div>
      <div className="flex items-center gap-2"><h3 className="text-sm font-semibold">{title}</h3><Badge tone={tone}>{items.length}</Badge></div>
      <ul className="mt-3 space-y-3 text-sm">{items.length === 0 ? <li className="text-ink-faint">None</li> : items.map((it, i) => <li key={i}><p className="text-ink">{it.h}</p><p className="text-ink-soft">{it.d}</p></li>)}</ul>
    </div>
  );
}
function Bullets({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return <div><h3 className="font-semibold">{title}</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-ink-soft">{items.map((x) => <li key={x}>{x}</li>)}</ul></div>;
}
