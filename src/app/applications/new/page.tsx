import { NewApplicationForm } from "@/components/NewApplicationForm";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "New application" };

export default async function NewApplication({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const mode = (await searchParams).mode === "general" ? "general" : "company";
  const db = await supabaseServer();
  const { data: resumes } = await db.from("resumes").select("id, label").order("created_at", { ascending: false });
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl">{mode === "company" ? "Prepare for a specific job" : "General interview practice"}</h1>
      <p className="mb-8 mt-2 text-ink-soft">
        {mode === "company"
          ? "Tell us about the job. Before the interview you'll see how your resume matches it, and the questions will be built around this exact role."
          : "Practise for a type of role without a specific company. Add a resume to make the questions about your experience."}
      </p>
      <NewApplicationForm mode={mode} resumes={resumes ?? []} />
    </div>
  );
}
