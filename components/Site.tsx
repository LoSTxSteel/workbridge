import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { LEGAL, legalName } from "@/lib/legal";
import { Logo } from "./AppShell";
import { createClient } from "@/lib/supabase/server";

// Header and footer for the public website (front page, prices, legal pages).
export async function SiteHeader() {
  const { data } = await (await createClient()).auth.getClaims(); // checks the login locally, no database trip
  const loggedIn = Boolean(data?.claims);
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-card">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5"><Logo /><span className="text-xl font-extrabold tracking-tight text-slate-900">worksbridge</span></Link>
        <nav className="ml-auto flex items-center gap-1 text-sm font-semibold sm:gap-2" aria-label="Website">
          <Link href="/pricing" className="hidden rounded-full px-3 py-2 text-slate-700 hover:bg-slate-100 sm:block">Prices</Link>
          {loggedIn ? (
            <Link href="/dashboard" className="rounded-full bg-brand-600 px-4 py-2 text-white hover:bg-brand-500">Go to dashboard</Link>
          ) : (
            <>
              <Link href="/login" className="whitespace-nowrap rounded-full px-3 py-2 text-slate-700 hover:bg-slate-100">Log in</Link>
              <Link href="/signup" className="whitespace-nowrap rounded-full bg-brand-600 px-4 py-2 text-white hover:bg-brand-500"><span className="sm:hidden">Free trial</span><span className="hidden sm:inline">Start free trial</span></Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-card pb-16 sm:pb-0">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-8 text-sm text-slate-500 sm:px-6">
        <span className="flex items-center gap-2"><Logo /> Worksbridge, for groundworks and trade businesses in the UK <span className="text-xs text-slate-400">{process.env.NEXT_PUBLIC_APP_VERSION}</span></span>
        <nav className="ml-auto flex gap-5" aria-label="Legal">
          <Link href="/pricing" className="hover:text-slate-800">Prices</Link>
          <Link href="/terms" className="hover:text-slate-800">Terms</Link>
          <Link href="/privacy" className="hover:text-slate-800">Privacy</Link>
          <Link href="/refunds" className="hover:text-slate-800">Refunds</Link>
        </nav>
        <p className="w-full text-xs text-slate-400">{legalName()}. {LEGAL.email}</p>
        {LEGAL.ico && (
          <a
            href={`https://ico.org.uk/ESDWebPages/Entry/${LEGAL.ico}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 hover:border-brand-600 hover:text-slate-900"
            title="Check our entry on the ICO's public register"
          >
            <ShieldCheck className="h-4 w-4 text-brand-600" aria-hidden />
            <span>Registered with the ICO <strong className="font-semibold text-slate-900">{LEGAL.ico}</strong></span>
          </a>
        )}
      </div>
    </footer>
  );
}
