import { LinkButton } from "@/components/ui";

const steps = [
  { n: "1", t: "Bring the real job", d: "Paste the job description and upload your resume. We map what the role needs against what you've done." },
  { n: "2", t: "Get interviewed", d: "One question at a time. Vague answers get follow-ups, strong answers get harder questions — like a real interviewer." },
  { n: "3", t: "See exactly why", d: "Every score comes from a named rubric. You get what was missing, a stronger example, and a plan for what to practise next." },
];

export default function Landing() {
  return (
    <div className="space-y-20">
      <section className="rise max-w-3xl pt-6">
        <p className="text-sm font-medium uppercase tracking-wider text-accent">Free mock interviews · for everyone</p>
        <h1 className="mt-4 text-4xl leading-[1.1] text-ink sm:text-6xl">Practise for the interview you actually have.</h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">
          Candor interviews you on <em>your</em> resume, the <em>exact</em> job description and the company you're applying to —
          then tells you, honestly and specifically, how to get better.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <LinkButton href="/signup">Start practising — it's free</LinkButton>
          <LinkButton href="/login" variant="secondary">I have an account</LinkButton>
        </div>
      </section>

      <section aria-labelledby="how" className="grid gap-8 sm:grid-cols-3">
        <h2 id="how" className="sr-only">How it works</h2>
        {steps.map((s) => (
          <div key={s.n} className="border-t border-line-strong pt-5">
            <p className="display text-3xl text-accent">{s.n}</p>
            <h3 className="mt-2 font-semibold text-ink">{s.t}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{s.d}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-10 border-t border-line pt-12 sm:grid-cols-2">
        <div>
          <h2 className="text-2xl">Honest by design</h2>
          <p className="mt-3 leading-relaxed text-ink-soft">
            We don't invent "real interview questions" from companies or pretend to know things we don't. Company context is labelled as
            verified, general knowledge, or hypothetical — so you know what to trust.
          </p>
        </div>
        <div>
          <h2 className="text-2xl">Free, and private</h2>
          <p className="mt-3 leading-relaxed text-ink-soft">
            There is no premium tier. Your original resume file is never stored — only the text needed to interview you — and you can delete
            everything at any time. We never use your data to train models.
          </p>
        </div>
      </section>
    </div>
  );
}
