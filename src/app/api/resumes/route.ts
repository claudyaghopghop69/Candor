import { z } from "zod";
import { extractText, UploadError } from "@/lib/documents/extract";
import { cleanText } from "@/lib/documents/validate";
import { getAI, handle, requireUser } from "@/lib/server/context";
import { LIMITS } from "@/lib/config";
import { LimitError } from "@/lib/interview/service";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Accepts multipart (file) or JSON ({text}). Stores extracted text + structured profile only. */
export async function POST(req: Request) {
  return handle(async () => {
    const { db, user, repo } = await requireUser();
    if ((await repo.countUsage(user.id, "resume_analysis", new Date(Date.now() - 86400000).toISOString())) >= LIMITS.uploadsPerDay)
      throw new LimitError("You've analysed several resumes today. Please try again tomorrow.");

    let text: string, fileName: string | null = null, label = "My resume";
    if (req.headers.get("content-type")?.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) throw new UploadError("No file received.");
      text = (await extractText(file)).text; fileName = file.name.slice(0, 200);
      label = String(form.get("label") || file.name.replace(/\.[^.]+$/, "")).slice(0, 120);
    } else {
      const body = z.object({ text: z.string().min(200, "Please paste at least a few lines of your resume.").max(60000), label: z.string().max(120).optional() }).parse(await req.json());
      text = cleanText(body.text); label = body.label || label;
    }

    await repo.logUsage(user.id, "resume_analysis");
    const profile = await getAI().analyzeResume(text);
    const { data, error } = await db.from("resumes").insert({ user_id: user.id, label, file_name: fileName, raw_text: text, profile }).select("id").single();
    if (error) throw error;
    return { id: data.id, profile };
  });
}

export async function GET() {
  return handle(async () => {
    const { db, user } = await requireUser();
    const { data, error } = await db.from("resumes").select("id, label, file_name, created_at").eq("user_id", user.id).order("created_at", { ascending: false });
    if (error) throw error;
    return { resumes: data };
  });
}
