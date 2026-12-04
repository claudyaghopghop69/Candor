"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { fetchRetry } from "@/lib/fetchRetry";
import { EXPERIENCE_LEVELS } from "@/lib/schemas";
import { EXPERIENCE_LABEL } from "@/lib/labels";
import { Button, Card, Field, Input, Notice, Select, Textarea } from "./ui";

type ResumeChoice = { kind: "existing"; id: string } | { kind: "upload" } | { kind: "paste" } | { kind: "none" };
interface Props { mode: "company" | "general"; resumes: { id: string; label: string }[] }

async function api<T>(url: string, init: RequestInit): Promise<T> {
  const res = await fetchRetry(url, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "Request failed");
  return body as T;
}

export function NewApplicationForm({ mode, resumes }: Props) {
  const router = useRouter();
  const [resume, setResume] = useState<ResumeChoice>(resumes[0] ? { kind: "existing", id: resumes[0].id } : { kind: "upload" });
  const [file, setFile] = useState<File | null>(null);
  const [pasted, setPasted] = useState("");
  const [jd, setJd] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadJdFile(f: File) {
    setError(null); setBusy("Reading job description…");
    try { const fd = new FormData(); fd.append("file", f); setJd((await api<{ text: string }>("/api/extract", { method: "POST", body: fd })).text); }
    catch (e) { setError((e as Error).message); } finally { setBusy(null); }
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(null);
    const f = new FormData(e.currentTarget);
    try {
      let resume_id: string | null = null;
      if (resume.kind === "existing") resume_id = resume.id;
      if (resume.kind === "upload" && file) {
        setBusy("Reading your resume…");
        const fd = new FormData(); fd.append("file", file);
        resume_id = (await api<{ id: string }>("/api/resumes", { method: "POST", body: fd })).id;
      }
      if (resume.kind === "paste" && pasted.trim()) {
        setBusy("Reading your resume…");
        resume_id = (await api<{ id: string }>("/api/resumes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: pasted }) })).id;
      }
      setBusy(jd ? "Analysing the job and matching it to your resume…" : "Setting things up…");
      const res = await api<{ id: string; warnings: string[] }>("/api/applications", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: mode, job_title: f.get("job_title"), company_name: f.get("company_name") || null, industry: f.get("industry") || null,
          experience_level: f.get("experience_level"), background: f.get("background") || null,
          focus_areas: String(f.get("focus_areas") || "").split(",").map((s) => s.trim()).filter(Boolean),
          jd_text: jd || null, resume_id, company_notes: f.get("company_notes") || null, round_info: f.get("round_info") || null,
          include_company_context: f.get("include_company_context") === "on",
        }),
      });
      router.push(`/applications/${res.id}${res.warnings.length ? `?warn=${encodeURIComponent(res.warnings.join(" "))}` : ""}`);
    } catch (err) { setError((err as Error).message); setBusy(null); }
  }

  const company = mode === "company";
  return (
    <form onSubmit={submit} className="space-y-6">
      <Card className="space-y-5">
        <h2 className="text-lg">{company ? "The job" : "The role"}</h2>
        {company && <Field label="Company" htmlFor="company_name"><Input id="company_name" name="company_name" required placeholder="e.g. Swiggy" maxLength={120} /></Field>}
        <Field label="Job title" htmlFor="job_title"><Input id="job_title" name="job_title" required placeholder={company ? "e.g. Operations Manager" : "e.g. Business Analyst"} maxLength={120} /></Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Your experience level" htmlFor="experience_level">
            <Select id="experience_level" name="experience_level" defaultValue="fresher">{EXPERIENCE_LEVELS.map((l) => <option key={l} value={l}>{EXPERIENCE_LABEL[l]}</option>)}</Select>
          </Field>
          <Field label="Industry" htmlFor="industry" hint="Optional"><Input id="industry" name="industry" placeholder="e.g. Consulting" maxLength={120} /></Field>
        </div>
        <Field label={company ? "Job description" : "Job description (optional)"} hint="Paste it, or upload a PDF/DOCX. This is what makes the interview specific to the job.">
          <Textarea name="jd" rows={7} value={jd} onChange={(e) => setJd(e.target.value)} maxLength={30000} required={company} placeholder="Paste the full job description…" />
          <input type="file" accept=".pdf,.docx,.txt" className="mt-2 block text-sm text-ink-soft file:mr-3 file:rounded-md file:border file:border-line-strong file:bg-surface file:px-3 file:py-1.5" onChange={(e) => e.target.files?.[0] && loadJdFile(e.target.files[0])} aria-label="Upload job description file" />
        </Field>
        {!company && (
          <>
            <Field label="Your background" htmlFor="background" hint="Optional — e.g. 'B.Com final year, interned in a bank'"><Textarea id="background" name="background" rows={2} maxLength={2000} /></Field>
            <Field label="Areas you want to practise" htmlFor="focus_areas" hint="Optional, comma-separated"><Input id="focus_areas" name="focus_areas" placeholder="SQL, stakeholder management, guesstimates" /></Field>
          </>
        )}
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg">Your resume</h2>
        <p className="text-sm text-ink-soft">We keep only the text — the original file is discarded after reading.</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Resume source">
          {resumes.length > 0 && <Choice on={resume.kind === "existing"} onClick={() => setResume({ kind: "existing", id: resumes[0].id })}>Use a saved resume</Choice>}
          <Choice on={resume.kind === "upload"} onClick={() => setResume({ kind: "upload" })}>Upload</Choice>
          <Choice on={resume.kind === "paste"} onClick={() => setResume({ kind: "paste" })}>Paste text</Choice>
          {!company && <Choice on={resume.kind === "none"} onClick={() => setResume({ kind: "none" })}>Skip</Choice>}
        </div>
        {resume.kind === "existing" && (
          <Select aria-label="Saved resume" value={resume.id} onChange={(e) => setResume({ kind: "existing", id: e.target.value })}>{resumes.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</Select>
        )}
        {resume.kind === "upload" && <input type="file" accept=".pdf,.docx,.txt" required={company} onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block text-sm text-ink-soft file:mr-3 file:rounded-md file:border file:border-line-strong file:bg-surface file:px-3 file:py-1.5" aria-label="Resume file (PDF, DOCX or TXT, up to 5 MB)" />}
        {resume.kind === "paste" && <Textarea rows={8} value={pasted} onChange={(e) => setPasted(e.target.value)} maxLength={60000} required={company} aria-label="Resume text" placeholder="Paste your resume text…" />}
      </Card>

      {company && (
        <Card className="space-y-5">
          <h2 className="text-lg">Optional context</h2>
          <Field label="What you know about the company" htmlFor="company_notes" hint="Anything from their website, news or people you've spoken to. Marked as 'from your notes'.">
            <Textarea id="company_notes" name="company_notes" rows={3} maxLength={8000} />
          </Field>
          <Field label="About this interview round" htmlFor="round_info" hint="e.g. 'Second round with the hiring manager, 45 minutes'"><Input id="round_info" name="round_info" maxLength={2000} /></Field>
          <label className="flex items-start gap-3 text-sm text-ink">
            <input type="checkbox" name="include_company_context" defaultChecked className="mt-0.5 size-4 accent-[var(--color-accent)]" />
            <span>Add general company context to the interview <span className="block text-ink-faint">Clearly labelled as unverified general knowledge. Untick for a JD-only interview.</span></span>
          </label>
        </Card>
      )}

      {error && <Notice tone="bad">{error}</Notice>}
      <div className="flex items-center gap-4">
        <Button type="submit" loading={!!busy}>{busy ?? "Analyse and continue"}</Button>
        {busy && <span className="text-sm text-ink-soft" aria-live="polite">This usually takes 10–30 seconds.</span>}
      </div>
    </form>
  );
}

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick}
      className={`rounded-full border px-4 py-1.5 text-sm ${on ? "border-accent bg-accent-soft text-accent" : "border-line-strong text-ink-soft hover:text-ink"}`}>{children}</button>
  );
}
