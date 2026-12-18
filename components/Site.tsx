import Link from "next/link";
import { DEMO_EMAIL } from "@/lib/demo";
import { ShieldCheck } from "lucide-react";
import { LEGAL, legalName } from "@/lib/legal";
import { Logo } from "./AppShell";
import { createClient } from "@/lib/supabase/server";

// Header and footer for the public website (front page, prices, legal pages).
export async function SiteHeader() {
  const { data } = await (await createClient()).auth.getClaims(); // checks the login locally, no database trip
  const loggedIn = Boolean(data?.claims) && data?.claims?.email !== DEMO_EMAIL; // demo visitors still see Demo, Log in and Free trial
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-card">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:gap-6 sm:px-6">
        {/* Narrow phones: logo only, so Demo, Log in and Free trial fit on one line. */}
        <Link href="/" aria-label="Worksbridge home" className="flex shrink-0 items-center gap-2.5"><Logo /><span className="hidden text-xl font-extrabold tracking-tight text-slate-900 min-[440px]:inline">worksbridge</span></Link>
        <nav className="ml-auto flex items-center gap-1 text-sm font-semibold sm:gap-2" aria-label="Website">
          <Link href="/pricing" className="hidden rounded-full px-3 py-2 text-slate-700 hover:bg-slate-100 sm:block">Prices</Link>
          <Link href="/guides" className="hidden rounded-full px-3 py-2 text-slate-700 hover:bg-slate-100 md:block">Guides</Link>
          <Link href="/cis-calculator" className="hidden whitespace-nowrap rounded-full px-3 py-2 text-slate-700 hover:bg-slate-100 lg:block">CIS calculator</Link>
          {loggedIn ? (
            <Link href="/dashboard" className="rounded-full bg-brand-600 px-4 py-2 text-white hover:bg-brand-500">Go to dashboard</Link>
          ) : (
            <>
              <form action="/demo" method="post">
                <button className="whitespace-nowrap rounded-full px-2.5 py-2 font-semibold text-slate-700 hover:bg-slate-100 sm:px-3">Demo</button>
              </form>
              <Link href="/login" className="whitespace-nowrap rounded-full px-2.5 py-2 text-slate-700 hover:bg-slate-100 sm:px-3">Log in</Link>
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
        <nav className="ml-auto flex flex-wrap gap-x-5 gap-y-2" aria-label="Legal">
          <Link href="/pricing" className="hover:text-slate-800">Prices</Link>
          <Link href="/guides" className="hover:text-slate-800">Guides</Link>
          <Link href="/cis-calculator" className="hover:text-slate-800">CIS calculator</Link>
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
            title="Check our entry on the ICO's public register"
            className="inline-flex items-center gap-3 rounded-xl border border-slate-200 bg-card py-2 pl-2 pr-4 shadow-sm hover:border-brand-600"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-white">
              <ShieldCheck className="h-5 w-5" aria-hidden />
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-bold text-slate-900">ICO registered</span>
              <span className="block text-xs text-slate-500">Reg. no. <span className="font-semibold tabular-nums text-slate-900">{LEGAL.ico}</span></span>
            </span>
          </a>
        )}
      </div>
    </footer>
  );
}
