"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Button, Field, Input, Notice } from "./ui";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const next = useSearchParams().get("next") ?? "/dashboard";
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false); const [error, setError] = useState<string | null>(null); const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(null); setLoading(true);
    const sb = supabaseBrowser();
    const redirect = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
    const { data, error } = mode === "signup"
      ? await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirect } })
      : await sb.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) return setError(error.message);
    if (mode === "signup" && !data.session) return setSent(true); // email confirmation required
    router.replace(next); router.refresh();
  }

  if (sent) return <Notice tone="accent">Check your inbox — we've sent a link to confirm <strong>{email}</strong>.</Notice>;
  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <Field label="Email" htmlFor="email"><Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Field label="Password" htmlFor="password" hint={mode === "signup" ? "At least 8 characters." : undefined}>
        <Input id="password" type="password" minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} required value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      {error && <Notice tone="bad">{error}</Notice>}
      <Button type="submit" loading={loading} className="w-full">{mode === "signup" ? "Create free account" : "Log in"}</Button>
      <p className="text-center text-sm text-ink-soft">
        {mode === "signup" ? <>Already have an account? <Link className="text-accent underline" href="/login">Log in</Link></> : <>New here? <Link className="text-accent underline" href="/signup">Create a free account</Link></>}
      </p>
    </form>
  );
}
