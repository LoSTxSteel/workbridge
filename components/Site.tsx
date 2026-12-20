import Link from "next/link";
import { DEMO_EMAIL } from "@/lib/demo";
import { Menu, ShieldCheck } from "lucide-react";
import { LEGAL, legalName } from "@/lib/legal";
import { Logo } from "./AppShell";
import { Contours } from "./Contours";
import { ThemeToggle } from "./ThemeToggle";
import { cookies } from "next/headers";

/** The website starts dark; light only if the visitor picked it. */
export async function siteDark() {
  return (await cookies()).get("theme")?.value !== "light";
}
import { createClient } from "@/lib/supabase/server";

const LINKS = [["/pricing", "Prices"], ["/guides", "Guides"], ["/cis-calculator", "CIS calculator"]] as const;

// Header and footer for the public website (front page, prices, legal pages).
export async function SiteHeader() {
  const { data } = await (await createClient()).auth.getClaims(); // checks the login locally, no database trip
  const loggedIn = Boolean(data?.claims) && data?.claims?.email !== DEMO_EMAIL; // demo visitors still see Demo, Log in and Free trial
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-card/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:gap-6 sm:px-6">
        <Link href="/" aria-label="Worksbridge home" className="flex shrink-0 items-center gap-2.5"><Logo /><span className="font-display hidden text-xl font-extrabold text-slate-900 min-[440px]:inline">worksbridge</span></Link>
        <nav className="hidden items-center gap-1 text-sm font-medium md:flex" aria-label="Website">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} className="relative rounded-md px-3 py-2 text-slate-600 after:absolute after:inset-x-3 after:bottom-1 after:h-0.5 after:origin-left after:scale-x-0 after:bg-brand-600 after:transition-transform hover:text-slate-900 hover:after:scale-x-100">{label}</Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 text-sm font-semibold sm:gap-2">
          <ThemeToggle />
          {loggedIn ? (
            <Link href="/dashboard" className="rounded-md bg-brand-600 px-4 py-2 text-white hover:bg-brand-500">Go to dashboard</Link>
          ) : (
            <>
              <form action="/demo" method="post" className="hidden sm:block">
                <button className="whitespace-nowrap rounded-md px-3 py-2 font-semibold text-slate-700 hover:bg-slate-100">Demo</button>
              </form>
              <Link href="/login" className="whitespace-nowrap rounded-md px-2.5 py-2 text-slate-700 hover:bg-slate-100 sm:px-3">Log in</Link>
              <Link href="/signup" className="whitespace-nowrap rounded-md bg-brand-600 px-4 py-2 text-white shadow-sm shadow-brand-600/30 hover:bg-brand-500"><span className="sm:hidden">Free trial</span><span className="hidden sm:inline">Start free trial</span></Link>
            </>
          )}
          {/* Phones and small tablets: the page links fold into a menu. */}
          <details className="group relative md:hidden">
            <summary className="flex cursor-pointer list-none items-center rounded-md p-2 text-slate-700 hover:bg-slate-100" aria-label="Menu"><Menu className="h-5 w-5" aria-hidden /></summary>
            <nav className="absolute right-0 top-12 w-56 rounded-xl border border-slate-200 bg-card p-2 shadow-xl" aria-label="Website">
              {LINKS.map(([href, label]) => <Link key={href} href={href} className="block rounded-md px-3 py-2.5 text-slate-800 hover:bg-slate-100">{label}</Link>)}
              {!loggedIn && (
                <form action="/demo" method="post" className="sm:hidden">
                  <button className="block w-full rounded-md px-3 py-2.5 text-left text-slate-800 hover:bg-slate-100">Look around a demo</button>
                </form>
              )}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-forest-950 pb-20 text-white/70 sm:pb-0">
      <Contours className="text-white/[0.07]" />
      <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <span className="flex items-center gap-2.5"><Logo /><span className="font-display text-xl font-extrabold text-white">worksbridge</span></span>
          <p className="mt-3 max-w-[34ch] text-sm leading-relaxed">Jobs, plant, people and money for small UK groundworks and trade firms. Made in Newton Aycliffe.</p>
          {LEGAL.ico && (
            <a href={`https://ico.org.uk/ESDWebPages/Entry/${LEGAL.ico}`} target="_blank" rel="noopener noreferrer" title="Check our entry on the ICO's public register"
              className="mt-5 inline-flex items-center gap-3 rounded-lg border border-white/15 py-2 pl-2 pr-4 hover:border-hivis">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-hivis text-forest-950"><ShieldCheck className="h-4 w-4" aria-hidden /></span>
              <span className="leading-tight"><span className="block text-sm font-semibold text-white">ICO registered</span><span className="block text-xs">Reg. no. <span className="tabular-nums text-white">{LEGAL.ico}</span></span></span>
            </a>
          )}
        </div>
        {[
          ["Product", [["/pricing", "Prices"], ["/guides", "Guides"], ["/cis-calculator", "CIS calculator"], ["/signup", "Start free trial"]]],
          ["Legal", [["/terms", "Terms"], ["/privacy", "Privacy"], ["/refunds", "Refunds"]]],
          ["Contact", [[`mailto:${LEGAL.email}`, LEGAL.email], [`mailto:${LEGAL.dataEmail}`, LEGAL.dataEmail]]],
        ].map(([title, links]) => (
          <nav key={title as string} aria-label={title as string}>
            <p className="text-sm font-semibold text-white">{title as string}</p>
            <ul className="mt-3 space-y-2 text-sm">
              {(links as string[][]).map(([href, label]) => <li key={href}><Link href={href} className="break-all hover:text-hivis">{label}</Link></li>)}
            </ul>
          </nav>
        ))}
      </div>
      <div className="relative border-t border-white/10">
        <p className="mx-auto max-w-6xl px-4 py-5 text-xs text-white/50 sm:px-6">{legalName()}. <span className="text-white/30">{process.env.NEXT_PUBLIC_APP_VERSION}</span></p>
      </div>
    </footer>
  );
}
