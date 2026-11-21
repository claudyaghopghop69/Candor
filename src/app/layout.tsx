import type { Metadata } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { APP_NAME, APP_TAGLINE } from "@/lib/config";
import { supabaseServer } from "@/lib/supabase/server";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-serif-display", weight: ["500", "600"] });

export const metadata: Metadata = { title: { default: `${APP_NAME} — free AI mock interviews`, template: `%s · ${APP_NAME}` }, description: APP_TAGLINE };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { data: { user } } = await (await supabaseServer()).auth.getUser();
  return (
    <html lang="en" className={`${inter.variable} ${serif.variable}`}>
      <body className="min-h-dvh">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:m-3 focus:rounded focus:bg-surface focus:px-3 focus:py-2">Skip to content</a>
        <header className="border-b border-line bg-paper/90 backdrop-blur sticky top-0 z-20">
          <nav className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5" aria-label="Main">
            <Link href={user ? "/dashboard" : "/"} className="display text-xl font-semibold text-ink">{APP_NAME}</Link>
            <div className="flex items-center gap-1 text-[15px]">
              {user ? (
                <>
                  <Link className="rounded-md px-3 py-2 text-ink-soft hover:text-ink" href="/dashboard">Dashboard</Link>
                  <Link className="hidden rounded-md px-3 py-2 text-ink-soft hover:text-ink sm:block" href="/settings/privacy">Privacy & data</Link>
                  <form action="/auth/signout" method="post"><button className="rounded-md px-3 py-2 text-ink-soft hover:text-ink">Sign out</button></form>
                </>
              ) : (
                <>
                  <Link className="rounded-md px-3 py-2 text-ink-soft hover:text-ink" href="/login">Log in</Link>
                  <Link className="rounded-lg bg-accent px-4 py-2 font-medium text-white" href="/signup">Start free</Link>
                </>
              )}
            </div>
          </nav>
        </header>
        <main id="main" className="mx-auto max-w-5xl px-5 py-8 sm:py-12">{children}</main>
        <footer className="mx-auto max-w-5xl px-5 py-10 text-sm text-ink-faint">
          {APP_NAME} is free for everyone. No subscriptions, no credits, no paywall. · <Link className="underline" href="/settings/privacy">Privacy</Link>
        </footer>
      </body>
    </html>
  );
}
