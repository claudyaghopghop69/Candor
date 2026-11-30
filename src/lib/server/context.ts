import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { InterviewAI } from "../ai/tasks";
import { providersFromEnv } from "../ai/registry";
import { AIOutputError } from "../ai/json";
import { ProviderError } from "../ai/provider";
import { SupabaseRepo } from "../db/repo";
import { InterviewService, LimitError, NotFoundError } from "../interview/service";
import { UploadError } from "../documents/extract";
import { LIMITS } from "../config";
import { supabaseServer } from "../supabase/server";

let ai: InterviewAI | null = null;
export const getAI = () => (ai ??= new InterviewAI(providersFromEnv()));

/** Resolve the signed-in user (verified with Supabase, not just the cookie) or throw 401. */
export async function requireUser() {
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) throw new HttpError(401, "Please sign in.");
  return { db, user, repo: new SupabaseRepo(db), service: new InterviewService(new SupabaseRepo(db), getAI(), LIMITS) };
}

export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }

/** Map every error to a safe, human message. Internal details go to server logs only. */
export function handle(fn: () => Promise<unknown>) {
  return fn().then((data) => NextResponse.json(data ?? { ok: true })).catch((e: unknown) => {
    if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
    if (e instanceof ZodError) return NextResponse.json({ error: "Some fields are missing or invalid.", issues: e.issues.slice(0, 5).map((i) => i.path.join(".") + ": " + i.message) }, { status: 400 });
    if (e instanceof UploadError) return NextResponse.json({ error: e.message }, { status: 400 });
    if (e instanceof LimitError) return NextResponse.json({ error: e.message }, { status: 429 });
    if (e instanceof NotFoundError) return NextResponse.json({ error: e.message }, { status: 404 });
    if (e instanceof AIOutputError || e instanceof ProviderError) {
      console.error("[ai]", e);
      return NextResponse.json({ error: "The AI interviewer is busy or returned something unusable. Your progress is saved — please try again in a moment." }, { status: 503 });
    }
    console.error("[api]", e instanceof Error ? e : JSON.stringify(e));
    return NextResponse.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
  });
}
