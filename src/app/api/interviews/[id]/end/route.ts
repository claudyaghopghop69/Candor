import { handle, requireUser } from "@/lib/server/context";
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => { const { user, service } = await requireUser(); await service.end(user.id, (await params).id); });
}
