"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { fetchRetry } from "@/lib/fetchRetry";
import { TYPE_LABEL } from "@/lib/labels";
import { Badge, Button, Notice, Spinner, Textarea } from "./ui";

export interface Msg { role: "interviewer" | "candidate" | "feedback"; text: string; meta?: string }
interface Props {
  sessionId: string; initial: Msg[]; competency: string; category: string;
  progress: { current: number; total: number }; startedAt: string; durationMin: number; ended: boolean;
}

export function InterviewRoom(p: Props) {
  const router = useRouter();
  const [msgs, setMsgs] = useState<Msg[]>(p.initial);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState<null | "answer" | "finish">(null);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState({ competency: p.competency, category: p.category, progress: p.progress });
  const [ended, setEnded] = useState(p.ended);
  const [now, setNow] = useState(() => Date.now());
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => { // greeting from the plan, shown once
    const o = sessionStorage.getItem(`opening:${p.sessionId}`);
    if (o) { setMsgs((m) => [{ role: "interviewer", text: o }, ...m]); sessionStorage.removeItem(`opening:${p.sessionId}`); }
  }, [p.sessionId]);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, busy]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(t); }, []);

  const minsLeft = Math.max(0, Math.round(p.durationMin - (now - new Date(p.startedAt).getTime()) / 60000));

  async function send(skipped: boolean) {
    if (!skipped && !answer.trim()) return;
    setError(null); setBusy("answer");
    const text = answer.trim();
    const res = await fetchRetry(`/api/interviews/${p.sessionId}/answer`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(skipped ? { skipped: true } : { skipped: false, answer: text }) });
    const body = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) return setError(body.error ?? "Something went wrong. Your answer wasn't lost — try again.");
    setAnswer("");
    const add: Msg[] = [{ role: "candidate", text: skipped ? "(Skipped)" : text }];
    if (body.feedback?.text) add.push({ role: "feedback", text: body.feedback.text, meta: `${body.feedback.score}/10` });
    if (body.ended) { add.push({ role: "interviewer", text: body.closing }); setMsgs((m) => [...m, ...add]); setEnded(true); return finish(); }
    add.push({ role: "interviewer", text: body.question, meta: body.isFollowUp ? "Follow-up" : undefined });
    setMsgs((m) => [...m, ...add]);
    setMeta({ competency: body.competency, category: body.category, progress: body.progress });
  }

  async function finish(endEarly = false) {
    setBusy("finish"); setError(null);
    if (endEarly) await fetch(`/api/interviews/${p.sessionId}/end`, { method: "POST" });
    const res = await fetchRetry(`/api/interviews/${p.sessionId}/finish`, { method: "POST" });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) { setBusy(null); setEnded(true); return setError(body.error ?? "We couldn't build your report. Try again."); }
    router.push(body.report ? `/interview/${p.sessionId}/report` : "/dashboard");
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col">
      <div className="sticky top-16 z-10 -mx-5 border-b border-line bg-paper/95 px-5 py-3 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">Question {meta.progress.current} of {meta.progress.total}</span>
            <Badge>{TYPE_LABEL[meta.category] ?? meta.category}</Badge>
            <Badge tone="accent">{meta.competency}</Badge>
          </div>
          <div className="flex items-center gap-3 text-ink-soft">
            <span aria-live="off">{minsLeft} min left</span>
            {!ended && <Button variant="ghost" className="h-9 px-3" onClick={() => confirm("End the interview now? You'll get a report on the questions answered so far.") && finish(true)} disabled={!!busy}>End interview</Button>}
          </div>
        </div>
        <div className="mt-2 h-1 rounded-full bg-line"><div className="h-1 rounded-full bg-accent transition-all" style={{ width: `${(meta.progress.current / meta.progress.total) * 100}%` }} /></div>
      </div>

      <ol className="space-y-5 py-6" aria-live="polite">
        {msgs.map((m, i) => (
          <li key={i} className={`rise ${m.role === "candidate" ? "ml-auto max-w-[85%]" : "max-w-[92%]"}`}>
            {m.role === "interviewer" && <p className="mb-1 text-xs font-medium uppercase tracking-wide text-ink-faint">Interviewer{m.meta && ` · ${m.meta}`}</p>}
            <div className={
              m.role === "candidate" ? "whitespace-pre-wrap rounded-2xl rounded-br-sm bg-accent px-4 py-3 text-white"
              : m.role === "feedback" ? "rounded-xl border border-warn/20 bg-warn-soft px-4 py-3 text-sm text-warn"
              : "whitespace-pre-wrap text-lg leading-relaxed text-ink display"
            }>
              {m.role === "feedback" && <strong className="mr-1">Feedback {m.meta}:</strong>}{m.text}
            </div>
          </li>
        ))}
        {busy === "answer" && <li className="flex items-center gap-2 text-sm text-ink-soft"><Spinner /> The interviewer is considering your answer…</li>}
        {busy === "finish" && <li className="flex items-center gap-2 text-sm text-ink-soft"><Spinner /> Scoring your answers and writing your report…</li>}
      </ol>
      <div ref={bottom} />

      {error && <div className="mb-3"><Notice tone="bad">{error}</Notice></div>}
      {ended && !busy && error && <Button onClick={() => finish()}>Retry building my report</Button>}
      {!ended && (
        <form className="sticky bottom-0 -mx-5 border-t border-line bg-paper px-5 py-4" onSubmit={(e) => { e.preventDefault(); send(false); }}>
          <label htmlFor="answer" className="sr-only">Your answer</label>
          <Textarea id="answer" rows={5} value={answer} maxLength={8000} disabled={!!busy} placeholder="Type your answer as you would say it…"
            onChange={(e) => setAnswer(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(false); } }} />
          <div className="mt-3 flex items-center justify-between">
            <span className="text-xs text-ink-faint">{answer.length > 0 ? `${answer.trim().split(/\s+/).length} words · ` : ""}Ctrl/⌘ + Enter to submit</span>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={() => send(true)} disabled={!!busy}>Skip</Button>
              <Button type="submit" loading={busy === "answer"} disabled={!answer.trim()}>Submit answer</Button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
