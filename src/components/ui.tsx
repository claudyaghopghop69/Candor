import Link from "next/link";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

type Variant = "primary" | "secondary" | "ghost" | "danger";
const variants: Record<Variant, string> = {
  primary: "bg-accent text-white hover:bg-[#184a3c] disabled:bg-ink-faint",
  secondary: "bg-surface text-ink border border-line-strong hover:border-ink-soft",
  ghost: "text-ink-soft hover:text-ink hover:bg-line/50",
  danger: "bg-surface text-bad border border-bad/40 hover:bg-bad-soft",
};
const btn = "inline-flex items-center justify-center gap-2 rounded-lg px-4 h-11 text-[15px] font-medium transition-colors disabled:cursor-not-allowed";

export function Button({ variant = "primary", loading, children, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean }) {
  return (
    <button {...p} disabled={p.disabled || loading} aria-busy={loading || undefined} className={cx(btn, variants[variant], className)}>
      {loading && <Spinner />}{children}
    </button>
  );
}
export function LinkButton({ href, variant = "primary", children, className }: { href: string; variant?: Variant; children: ReactNode; className?: string }) {
  return <Link href={href} className={cx(btn, variants[variant], className)}>{children}</Link>;
}
export function Spinner() {
  return <span className="inline-block size-4 rounded-full border-2 border-current border-r-transparent animate-spin" aria-hidden />;
}
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx("rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6", className)}>{children}</section>;
}
export function SectionTitle({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return <div className="mb-4"><h2 className="text-xl text-ink">{children}</h2>{hint && <p className="mt-1 text-sm text-ink-soft">{hint}</p>}</div>;
}
export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink">{label}</label>
      {children}
      {hint && !error && <p className="text-[13px] text-ink-faint">{hint}</p>}
      {error && <p className="text-[13px] text-bad" role="alert">{error}</p>}
    </div>
  );
}
const input = "w-full rounded-lg border border-line-strong bg-surface px-3 text-[15px] text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none";
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx(input, "h-11", p.className)} />;
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={cx(input, "py-2.5 leading-relaxed", p.className)} />;
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx(input, "h-11 pr-8", p.className)} />;

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "accent" | "warn" | "bad" }) {
  const t = { neutral: "bg-line/60 text-ink-soft", accent: "bg-accent-soft text-accent", warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad" }[tone];
  return <span className={cx("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", t)}>{children}</span>;
}
export function Notice({ children, tone = "warn" }: { children: ReactNode; tone?: "warn" | "bad" | "accent" }) {
  const t = { warn: "bg-warn-soft text-warn border-warn/20", bad: "bg-bad-soft text-bad border-bad/20", accent: "bg-accent-soft text-accent border-accent/20" }[tone];
  return <div role={tone === "bad" ? "alert" : "status"} className={cx("rounded-lg border px-4 py-3 text-sm", t)}>{children}</div>;
}
export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-dashed border-line-strong px-6 py-10 text-center">
      <p className="font-medium text-ink">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-ink-soft">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
export function ScoreBar({ score, max = 10, label }: { score: number; max?: number; label: string }) {
  const pct = Math.max(0, Math.min(100, (score / max) * 100));
  const tone = pct >= 70 ? "bg-good" : pct >= 45 ? "bg-warn" : "bg-bad";
  return (
    <div>
      <div className="flex justify-between text-sm"><span className="text-ink">{label}</span><span className="tabular-nums text-ink-soft">{score}/{max}</span></div>
      <div className="mt-1.5 h-2 rounded-full bg-line" role="meter" aria-valuenow={score} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
        <div className={cx("h-2 rounded-full", tone)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
export { cx };
