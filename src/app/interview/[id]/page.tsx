import { notFound, redirect } from "next/navigation";
import { InterviewRoom, type Msg } from "@/components/InterviewRoom";
import type { InterviewConfig, InterviewPlan } from "@/lib/schemas";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "Interview" };

export default async function InterviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await supabaseServer();
  const { data: s } = await db.from("interview_sessions").select("id, status, config, plan, state, started_at").eq("id", id).maybeSingle();
  if (!s) notFound();
  if (s.status === "completed") redirect(`/interview/${id}/report`);
  const { data: turns } = await db.from("interview_turns").select("seq, question, answer, skipped, is_follow_up, competency, category, evaluation").eq("session_id", id).order("seq");

  const config = s.config as InterviewConfig; const plan = s.plan as InterviewPlan;
  const state = s.state as { cursor: number; done: boolean };
  const msgs: Msg[] = [];
  for (const t of turns ?? []) {
    msgs.push({ role: "interviewer", text: t.question, meta: t.is_follow_up ? "Follow-up" : undefined });
    if (t.answer || t.skipped) msgs.push({ role: "candidate", text: t.skipped ? "(Skipped)" : t.answer! });
  }
  const last = turns?.[turns.length - 1];
  return (
    <InterviewRoom sessionId={id} initial={msgs} competency={last?.competency ?? ""} category={last?.category ?? config.interview_type}
      progress={{ current: Math.min(state.cursor + 1, plan.items.length), total: plan.items.length }}
      startedAt={s.started_at} durationMin={config.duration_minutes} ended={state.done || s.status !== "in_progress"} />
  );
}
