import { z } from "zod";
import { ExperienceLevel } from "@/lib/schemas";
import { getAI, handle, requireUser } from "@/lib/server/context";

export const runtime = "nodejs";
export const maxDuration = 60;

const Body = z.object({
  kind: z.enum(["general", "company"]),
  job_title: z.string().trim().min(2).max(120),
  company_name: z.string().trim().max(120).optional().nullable(),
  industry: z.string().trim().max(120).optional().nullable(),
  experience_level: ExperienceLevel,
  background: z.string().trim().max(2000).optional().nullable(),
  focus_areas: z.array(z.string().trim().max(80)).max(10).default([]),
  jd_text: z.string().trim().max(30000).optional().nullable(),
  resume_id: z.string().uuid().optional().nullable(),
  company_notes: z.string().trim().max(8000).optional().nullable(),
  include_company_context: z.boolean().default(true),
  round_info: z.string().trim().max(2000).optional().nullable(),
}).refine((b) => b.kind === "general" || (b.company_name && b.company_name.length > 1), { message: "Company name is required", path: ["company_name"] });

/**
 * Creates an application and runs the pre-interview analysis (JD → role profile,
 * company context, resume–JD match). Each AI step is independent: if one fails,
 * the application is still saved and the user sees what's missing.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const { db, user, repo } = await requireUser();
    const b = Body.parse(await req.json());
    const ai = getAI();
    const warnings: string[] = [];

    const { data: app, error } = await db.from("applications").insert({
      user_id: user.id, kind: b.kind, job_title: b.job_title, company_name: b.kind === "company" ? b.company_name : null,
      industry: b.industry || null, experience_level: b.experience_level, background: b.background || null, focus_areas: b.focus_areas,
      jd_text: b.jd_text || null, resume_id: b.resume_id || null, company_notes: b.company_notes || null, round_info: b.round_info || null,
    }).select("id").single();
    if (error) throw error;

    const patch: Record<string, unknown> = {};
    let candidate = null;
    if (b.resume_id) {
      const r = await db.from("resumes").select("profile").eq("id", b.resume_id).eq("user_id", user.id).maybeSingle();
      candidate = r.data?.profile ?? null;
    }

    if (b.jd_text && b.jd_text.length > 80) {
      await repo.logUsage(user.id, "jd_analysis");
      try { patch.role_profile = await ai.analyzeJobDescription(b.jd_text, b.job_title); }
      catch (e) { console.error("[jd]", e); warnings.push("We couldn't analyse the job description just now. You can still practise; try re-analysing later."); }
    }
    if (b.kind === "company" && b.include_company_context && b.company_name) {
      try { patch.company_profile = await ai.summarizeCompany(b.company_name, b.job_title, b.company_notes || null, []); }
      catch (e) { console.error("[company]", e); warnings.push("Company context isn't available right now."); }
    }
    if (patch.role_profile) {
      try { patch.match_report = await ai.matchCandidate(candidate, patch.role_profile as never, b.experience_level); }
      catch (e) { console.error("[match]", e); warnings.push("The resume–JD match couldn't be generated just now."); }
    }
    if (Object.keys(patch).length) await db.from("applications").update(patch).eq("id", app.id).eq("user_id", user.id);
    return { id: app.id, warnings };
  });
}
