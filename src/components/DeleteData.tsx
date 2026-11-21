"use client";
import { useState } from "react";
import { Button, Notice } from "./ui";

const OPTIONS = [
  { scope: "history", label: "Delete interview history", body: "All interviews, answers, reports and progress scores." },
  { scope: "resumes", label: "Delete saved resumes", body: "Extracted resume text and profiles. Applications keep working without them." },
  { scope: "everything", label: "Delete my account and all data", body: "Everything above, plus applications and your login. This cannot be undone." },
] as const;

export function DeleteData() {
  const [busy, setBusy] = useState<string | null>(null); const [msg, setMsg] = useState<{ tone: "accent" | "bad"; text: string } | null>(null);
  async function run(scope: string, label: string) {
    if (!confirm(`${label}? This cannot be undone.`)) return;
    setBusy(scope); setMsg(null);
    const res = await fetch("/api/account", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scope }) });
    const body = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) return setMsg({ tone: "bad", text: body.error ?? "Deletion failed." });
    if (scope === "everything") { window.location.href = "/"; return; }
    setMsg({ tone: "accent", text: "Deleted." });
  }
  return (
    <div className="space-y-4">
      {OPTIONS.map((o) => (
        <div key={o.scope} className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4 last:border-0">
          <div><p className="font-medium">{o.label}</p><p className="text-sm text-ink-soft">{o.body}</p></div>
          <Button variant="danger" loading={busy === o.scope} onClick={() => run(o.scope, o.label)}>{o.scope === "everything" ? "Delete account" : "Delete"}</Button>
        </div>
      ))}
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
    </div>
  );
}
