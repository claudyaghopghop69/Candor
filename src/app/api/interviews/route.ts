import { z } from "zod";
import { handle, requireUser } from "@/lib/server/context";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  return handle(async () => {
    const { user, service } = await requireUser();
    const b = z.object({ application_id: z.string().uuid(), config: z.record(z.unknown()).default({}) }).parse(await req.json());
    return service.start(user.id, b.application_id, b.config);
  });
}
