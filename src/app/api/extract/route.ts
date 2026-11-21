// Extract text from an uploaded JD (or resume) without storing anything.
import { extractText, UploadError } from "@/lib/documents/extract";
import { handle, requireUser } from "@/lib/server/context";
import { LIMITS } from "@/lib/config";
import { LimitError } from "@/lib/interview/service";

export const runtime = "nodejs";
export async function POST(req: Request) {
  return handle(async () => {
    const { user, repo } = await requireUser();
    if ((await repo.countUsage(user.id, "jd_analysis", new Date(Date.now() - 86400000).toISOString())) >= LIMITS.uploadsPerDay * 2) throw new LimitError("Daily upload limit reached.");
    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) throw new UploadError("No file received.");
    return { text: (await extractText(file)).text };
  });
}
