"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { fetchRetry } from "@/lib/fetchRetry";
import { DIFFICULTIES, INTERVIEW_TYPES, STYLES } from "@/lib/schemas";
import { STYLE_LABEL, TYPE_LABEL } from "@/lib/labels";
import { Button, Field, Notice, Select } from "./ui";

export function ConfigForm({ applicationId, focus }: { applicationId: string; focus?: string }) {
  const router = useRouter();
  const [advanced, setAdvanced] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError(null);
    const f = new FormData(e.currentTarget);
    const config = {
      interview_type: f.get("interview_type"), difficulty: f.get("difficulty"), style: f.get("style"),
      question_count: Number(f.get("question_count") ?? 8), duration_minutes: Number(f.get("duration_minutes") ?? 30),
      follow_ups: f.get("follow_ups") !== "off", feedback_timing: f.get("feedback_timing") ?? "at_end",
    };
    const res = await fetchRetry("/api/interviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ application_id: applicationId, config }) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) { setBusy(false); return setError(body.error ?? "Couldn't start the interview."); }
    sessionStorage.setItem(`opening:${body.sessionId}`, body.opening ?? "");
    router.push(`/interview/${body.sessionId}`);
  }

  return (
    <form onSubmit={start} className="space-y-5">
      {focus && <Notice tone="accent">This interview will prioritise your weakest areas: {focus}.</Notice>}
      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="Interview type" htmlFor="interview_type">
          <Select id="interview_type" name="interview_type" defaultValue="full">{INTERVIEW_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</Select>
        </Field>
        <Field label="Difficulty" htmlFor="difficulty" hint="Adjusts as you go">
          <Select id="difficulty" name="difficulty" defaultValue="moderate">{DIFFICULTIES.map((d) => <option key={d} value={d}>{d[0].toUpperCase() + d.slice(1)}</option>)}</Select>
        </Field>
        <Field label="Interviewer" htmlFor="style">
          <Select id="style" name="style" defaultValue="professional">{STYLES.map((s) => <option key={s} value={s}>{STYLE_LABEL[s]}</option>)}</Select>
        </Field>
      </div>
      <button type="button" className="text-sm text-accent underline" onClick={() => setAdvanced((a) => !a)} aria-expanded={advanced}>{advanced ? "Hide" : "More"} options</button>
      {advanced && (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Main questions" htmlFor="question_count"><Select id="question_count" name="question_count" defaultValue="8">{[5, 8, 10, 12, 15].map((n) => <option key={n}>{n}</option>)}</Select></Field>
          <Field label="Time limit (minutes)" htmlFor="duration_minutes"><Select id="duration_minutes" name="duration_minutes" defaultValue="30">{[15, 30, 45, 60].map((n) => <option key={n}>{n}</option>)}</Select></Field>
          <Field label="Follow-up questions" htmlFor="follow_ups"><Select id="follow_ups" name="follow_ups" defaultValue="on"><option value="on">On — probe my answers</option><option value="off">Off</option></Select></Field>
          <Field label="Feedback" htmlFor="feedback_timing"><Select id="feedback_timing" name="feedback_timing" defaultValue="at_end"><option value="at_end">At the end (more realistic)</option><option value="after_each">After each answer</option></Select></Field>
        </div>
      )}
      {error && <Notice tone="bad">{error}</Notice>}
      <Button type="submit" loading={busy}>{busy ? "Preparing your interviewer…" : "Start interview"}</Button>
    </form>
  );
}
