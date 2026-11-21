import { z } from "zod";
import { handle, requireUser } from "@/lib/server/context";

export const runtime = "nodejs";
export const maxDuration = 60;

const Body = z.union([
  z.object({ skipped: z.literal(true), answer: z.string().max(0).default("") }),
  z.object({ skipped: z.literal(false).default(false), answer: z.string().trim().min(1, "Please type an answer, or skip.").max(8000) }),
]);

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { user, service } = await requireUser();
    const { id } = await params;
    const b = Body.parse(await req.json());
    return service.answer(user.id, id, { answer: b.answer ?? "", skipped: b.skipped });
  });
}
