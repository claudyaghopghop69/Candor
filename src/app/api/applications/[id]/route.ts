import { z } from "zod";
import { handle, requireUser } from "@/lib/server/context";

const Patch = z.object({
  status: z.enum(["preparing", "applied", "interview_scheduled", "interview_completed", "rejected", "offer_received"]).optional(),
  notes: z.string().max(8000).optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { db, user } = await requireUser();
    const { id } = await params;
    const { error } = await db.from("applications").update(Patch.parse(await req.json())).eq("id", id).eq("user_id", user.id);
    if (error) throw error;
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { db, user } = await requireUser();
    const { id } = await params;
    const { error } = await db.from("applications").delete().eq("id", id).eq("user_id", user.id); // cascades to sessions, turns, reports
    if (error) throw error;
  });
}
