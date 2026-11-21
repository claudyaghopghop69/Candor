import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { Card } from "@/components/ui";

export const metadata = { title: "Log in" };
export default function Page() {
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-6 text-3xl">Welcome back</h1>
      <Card><Suspense><AuthForm mode="login" /></Suspense></Card>
    </div>
  );
}
