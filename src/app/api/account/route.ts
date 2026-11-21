import { z } from "zod";
import { handle, requireUser } from "@/lib/server/context";
import { supabaseAdmin } from "@/lib/supabase/server";

/** User-controlled deletion. scope: history | resumes | everything */
export async function DELETE(req: Request) {
  return handle(async () => {
    const { db, user } = await requireUser();
    const { scope } = z.object({ scope: z.enum(["history", "resumes", "everything"]) }).parse(await req.json());
    const del = async (t: string) => { const { error } = await db.from(t).delete().eq("user_id", user.id); if (error) throw error; };
    if (scope === "history" || scope === "everything") await del("interview_sessions"); // cascades turns, reports, scores
    if (scope === "resumes" || scope === "everything") await del("resumes");
    if (scope === "everything") {
      await del("applications");
      const admin = supabaseAdmin();
      if (admin) { const { error } = await admin.auth.admin.deleteUser(user.id); if (error) throw error; } // cascades profile + usage
      await db.auth.signOut();
      return { ok: true, accountDeleted: Boolean(admin) };
    }
    return { ok: true };
  });
}
