import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge, Card, EmptyState, LinkButton, SectionTitle } from "@/components/ui";
import { STATUS_LABEL, TYPE_LABEL } from "@/lib/labels";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");

  const [apps, sessions, progress] = await Promise.all([
    db.from("applications").select("id, kind, company_name, job_title, status, updated_at, interview_sessions(id, overall_score, status, started_at)").order("updated_at", { ascending: false }).limit(20),
    db.from("interview_sessions").select("id, interview_type, status, overall_score, started_at, application:applications(job_title, company_name)").order("started_at", { ascending: false }).limit(6),
    db.from("competency_progress").select("competency, latest_score, previous_score, attempts").order("latest_score", { ascending: true }).limit(5),
  ]);
  const name = user.email?.split("@")[0];

  return (
    <div className="space-y-10">
      <header className="rise flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ink-soft">Welcome back{name ? `, ${name}` : ""}</p>
          <h1 className="mt-1 text-3xl sm:text-4xl">What are you preparing for?</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <LinkButton href="/applications/new?mode=company">Prepare for a specific job</LinkButton>
          <LinkButton href="/applications/new?mode=general" variant="secondary">General practice</LinkButton>
        </div>
      </header>

      <section>
        <SectionTitle hint="Each keeps its own job description, resume version, interviews and reports.">Your applications</SectionTitle>
        {!apps.data?.length ? (
          <EmptyState title="No applications yet" body="Add the company and job you're applying for — or start a general practice track for a role." action={<LinkButton href="/applications/new?mode=company">Add your first application</LinkButton>} />
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
            {apps.data.map((a) => {
              const done = (a.interview_sessions ?? []).filter((s) => s.status === "completed").sort((x, y) => y.started_at.localeCompare(x.started_at));
              return (
                <li key={a.id}>
                  <Link href={`/applications/${a.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-paper">
                    <div>
                      <p className="font-medium text-ink">{a.job_title}{a.company_name && <span className="text-ink-soft"> · {a.company_name}</span>}</p>
                      <p className="mt-0.5 text-sm text-ink-faint">{a.kind === "general" ? "General practice" : STATUS_LABEL[a.status]} · {done.length} completed interview{done.length === 1 ? "" : "s"}</p>
                    </div>
                    {done[0]?.overall_score != null && <Badge tone="accent">Latest {Math.round(Number(done[0].overall_score))}/100</Badge>}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <SectionTitle hint="Lowest latest scores across all your interviews.">Focus areas</SectionTitle>
          {!progress.data?.length ? <p className="text-sm text-ink-soft">Complete an interview to see which competencies need work.</p> : (
            <ul className="space-y-3">
              {progress.data.map((p) => {
                const delta = p.previous_score != null ? Number(p.latest_score) - Number(p.previous_score) : null;
                return (
                  <li key={p.competency} className="flex items-center justify-between text-sm">
                    <span className="text-ink">{p.competency}</span>
                    <span className="tabular-nums text-ink-soft">
                      {Number(p.latest_score)}/10
                      {delta !== null && <span className={delta >= 0 ? "ml-2 text-good" : "ml-2 text-bad"}>{delta >= 0 ? "+" : ""}{delta.toFixed(1)}</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card>
          <SectionTitle>Recent interviews</SectionTitle>
          {!sessions.data?.length ? <p className="text-sm text-ink-soft">Your interview history will appear here.</p> : (
            <ul className="space-y-3 text-sm">
              {sessions.data.map((s) => {
                const app = s.application as unknown as { job_title: string; company_name: string | null } | null;
                const href = s.status === "completed" ? `/interview/${s.id}/report` : `/interview/${s.id}`;
                return (
                  <li key={s.id} className="flex items-center justify-between gap-3">
                    <Link href={href} className="text-ink hover:underline">{TYPE_LABEL[s.interview_type]} — {app?.job_title}{app?.company_name ? ` · ${app.company_name}` : ""}</Link>
                    <span className="shrink-0 text-ink-faint">{s.status === "completed" ? `${Math.round(Number(s.overall_score))}/100` : s.status === "in_progress" ? "Resume" : "Ended"}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
