import { handle, requireUser } from "@/lib/server/context";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { user, service, repo } = await requireUser();
    await repo.logUsage(user.id, "report");
    return { report: await service.finish(user.id, (await params).id) };
  });
}
